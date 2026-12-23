use serde::Serialize;
use tauri::State;

use crate::db::migrations;
use crate::state::AppState;

/// Static build information plus live database facts.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppInfo {
    pub app_version: String,
    pub schema_version: u32,
    pub db_path: String,
    pub db_size_bytes: u64,
    pub os: String,
}

#[tauri::command]
pub fn get_app_info(state: State<'_, AppState>) -> Result<AppInfo, String> {
    let conn = state
        .db
        .lock()
        .map_err(|_| "database lock is poisoned".to_string())?;

    Ok(AppInfo {
        app_version: env!("CARGO_PKG_VERSION").to_string(),
        schema_version: migrations::current_version(&conn)?,
        db_path: state.db_path.to_string_lossy().into_owned(),
        db_size_bytes: std::fs::metadata(&state.db_path)
            .map(|meta| meta.len())
            .unwrap_or(0),
        os: std::env::consts::OS.to_string(),
    })
}
