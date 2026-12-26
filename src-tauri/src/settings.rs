//! Application settings: a small typed layer on top of the `settings` table.
//!
//! Values are validated while loading: a corrupted or unknown value falls back
//! to its default instead of breaking the UI. `save` writes every field in a
//! single transaction so a crash can never leave a half-written preference set.

use rusqlite::{Connection, OptionalExtension};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "lowercase")]
pub enum ThemeMode {
    Light,
    Dark,
    #[default]
    System,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "lowercase")]
pub enum Language {
    #[default]
    Tr,
    En,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct AppSettings {
    pub theme: ThemeMode,
    pub language: Language,
    pub sidebar_collapsed: bool,
    pub minimize_to_tray: bool,
    pub hidden_modules: Vec<String>,
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            theme: ThemeMode::System,
            language: Language::Tr,
            sidebar_collapsed: false,
            minimize_to_tray: true,
            hidden_modules: Vec::new(),
        }
    }
}

fn theme_key(theme: ThemeMode) -> &'static str {
    match theme {
        ThemeMode::Light => "light",
        ThemeMode::Dark => "dark",
        ThemeMode::System => "system",
    }
}

fn language_key(language: Language) -> &'static str {
    match language {
        Language::Tr => "tr",
        Language::En => "en",
    }
}

fn get_raw(conn: &Connection, key: &str) -> Option<String> {
    conn.query_row("SELECT value FROM settings WHERE key = ?1", [key], |row| {
        row.get(0)
    })
    .optional()
    .ok()
    .flatten()
}

/// Loads settings, falling back to defaults for missing or invalid values.
pub fn load(conn: &Connection) -> AppSettings {
    let mut settings = AppSettings::default();

    if let Some(raw) = get_raw(conn, "theme") {
        settings.theme = match raw.as_str() {
            "light" => ThemeMode::Light,
            "dark" => ThemeMode::Dark,
            _ => ThemeMode::System,
        };
    }

    if let Some(raw) = get_raw(conn, "language") {
        settings.language = match raw.as_str() {
            "en" => Language::En,
            _ => Language::Tr,
        };
    }

    if let Some(raw) = get_raw(conn, "sidebar_collapsed") {
        settings.sidebar_collapsed = matches!(raw.as_str(), "true" | "1");
    }

    if let Some(raw) = get_raw(conn, "minimize_to_tray") {
        settings.minimize_to_tray = matches!(raw.as_str(), "true" | "1");
    }

    if let Some(raw) = get_raw(conn, "hidden_modules") {
        if let Ok(list) = serde_json::from_str::<Vec<String>>(&raw) {
            settings.hidden_modules = list;
        }
    }

    settings
}

/// Persists every field atomically.
pub fn save(conn: &mut Connection, settings: &AppSettings) -> rusqlite::Result<()> {
    let tx = conn.transaction()?;

    let hidden_json = serde_json::to_string(&settings.hidden_modules).unwrap_or_else(|_| "[]".to_string());
    let entries: [(&str, String); 5] = [
        ("theme", theme_key(settings.theme).to_string()),
        ("language", language_key(settings.language).to_string()),
        ("sidebar_collapsed", settings.sidebar_collapsed.to_string()),
        ("minimize_to_tray", settings.minimize_to_tray.to_string()),
        ("hidden_modules", hidden_json),
    ];

    for (key, value) in entries {
        tx.execute(
            "INSERT INTO settings (key, value) VALUES (?1, ?2)
             ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            (key, value),
        )?;
    }

    tx.commit()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::open_in_memory;

    #[test]
    fn defaults_are_used_when_the_table_is_empty() {
        let conn = open_in_memory();
        let loaded = load(&conn);
        assert_eq!(loaded, AppSettings::default());
        assert_eq!(loaded.theme, ThemeMode::System);
        assert_eq!(loaded.language, Language::Tr);
        assert!(!loaded.sidebar_collapsed);
        assert!(loaded.minimize_to_tray);
        assert!(loaded.hidden_modules.is_empty());
    }

    #[test]
    fn save_then_load_roundtrips_every_field() {
        let mut conn = open_in_memory();
        let wanted = AppSettings {
            theme: ThemeMode::Dark,
            language: Language::En,
            sidebar_collapsed: true,
            minimize_to_tray: false,
            hidden_modules: vec!["automation".to_string(), "learn".to_string()],
        };
        save(&mut conn, &wanted).unwrap();
        assert_eq!(load(&conn), wanted);
    }

    #[test]
    fn save_overwrites_previous_values_in_place() {
        let mut conn = open_in_memory();
        save(&mut conn, &AppSettings::default()).unwrap();
        let wanted = AppSettings {
            theme: ThemeMode::Light,
            language: Language::En,
            sidebar_collapsed: true,
            minimize_to_tray: false,
            hidden_modules: vec!["habits".to_string()],
        };
        save(&mut conn, &wanted).unwrap();

        assert_eq!(load(&conn), wanted);
        let row_count: i64 = conn
            .query_row("SELECT COUNT(*) FROM settings", [], |row| row.get(0))
            .unwrap();
        assert_eq!(row_count, 5);
    }

    #[test]
    fn invalid_stored_values_fall_back_to_defaults() {
        let conn = open_in_memory();
        conn.execute(
            "INSERT INTO settings (key, value) VALUES ('theme', 'neon')",
            [],
        )
        .unwrap();
        conn.execute(
            "INSERT INTO settings (key, value) VALUES ('language', 'xx')",
            [],
        )
        .unwrap();

        let loaded = load(&conn);
        assert_eq!(loaded.theme, ThemeMode::System);
        assert_eq!(loaded.language, Language::Tr);
    }
}
