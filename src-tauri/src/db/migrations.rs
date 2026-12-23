//! Versioned SQLite schema migrations.
//!
//! The current schema version is tracked with SQLite's built-in
//! `PRAGMA user_version`, so no bookkeeping table is needed. Each migration
//! runs inside a transaction together with its version bump: either both apply
//! or neither does.

use rusqlite::Connection;

/// Highest schema version understood by this build of Tasque.
pub const SCHEMA_VERSION: u32 = 3;

/// Migration 1 — the Phase 1 foundation.
///
/// `settings` is a typed key/value store. The Rust layer validates every value
/// before writing it, so the database never holds an unparseable setting.
const MIGRATION_1: &str = r#"
CREATE TABLE IF NOT EXISTS settings (
    key   TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
) WITHOUT ROWID;
"#;

/// Migration 2 — Phase 2: task management foundation.
///
/// Tables: categories, tags, task_tags, tasks, subtasks, reminders,
/// recurrence_rules. All timestamps are stored as ISO-8601 TEXT.
const MIGRATION_2: &str = r#"
CREATE TABLE IF NOT EXISTS categories (
    id          TEXT PRIMARY KEY NOT NULL,
    name        TEXT NOT NULL,
    color       TEXT NOT NULL DEFAULT '#4f46e5',
    created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS tags (
    id          TEXT PRIMARY KEY NOT NULL,
    name        TEXT NOT NULL,
    color       TEXT NOT NULL DEFAULT '#0e7490',
    created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS task_tags (
    task_id TEXT NOT NULL,
    tag_id  TEXT NOT NULL,
    PRIMARY KEY (task_id, tag_id),
    FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
    FOREIGN KEY (tag_id)  REFERENCES tags(id)  ON DELETE CASCADE
) WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS tasks (
    id                 TEXT PRIMARY KEY NOT NULL,
    title              TEXT NOT NULL,
    description        TEXT NOT NULL DEFAULT '',
    start_date         TEXT,
    due_date           TEXT,
    start_time         TEXT,
    end_time           TEXT,
    priority           TEXT NOT NULL DEFAULT 'medium',
    category_id        TEXT REFERENCES categories(id) ON DELETE SET NULL,
    status             TEXT NOT NULL DEFAULT 'todo',
    estimated_duration INTEGER NOT NULL DEFAULT 0,
    actual_duration    INTEGER NOT NULL DEFAULT 0,
    attachments        TEXT NOT NULL DEFAULT '[]',
    linked_note_ids    TEXT NOT NULL DEFAULT '[]',
    created_at         TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at         TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS subtasks (
    id          TEXT PRIMARY KEY NOT NULL,
    task_id     TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    title       TEXT NOT NULL,
    completed   INTEGER NOT NULL DEFAULT 0,
    order_index INTEGER NOT NULL DEFAULT 0,
    created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS reminders (
    id           TEXT PRIMARY KEY NOT NULL,
    task_id      TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    trigger_type TEXT NOT NULL DEFAULT 'datetime',
    trigger_time TEXT NOT NULL,
    snooze_until TEXT,
    status       TEXT NOT NULL DEFAULT 'pending',
    created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS recurrence_rules (
    id                 TEXT PRIMARY KEY NOT NULL,
    task_id            TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    frequency          TEXT NOT NULL DEFAULT 'daily',
    interval           INTEGER NOT NULL DEFAULT 1,
    days_of_week       TEXT NOT NULL DEFAULT '[]',
    end_date           TEXT,
    repeat_until_done  INTEGER NOT NULL DEFAULT 0,
    created_at         TEXT NOT NULL DEFAULT (datetime('now'))
);
"#;

/// Migration 3 — Phase 2 completion: reminder channels, notification history,
/// and query indexes.
const MIGRATION_3: &str = r#"
ALTER TABLE reminders ADD COLUMN channel TEXT NOT NULL DEFAULT 'toast';
ALTER TABLE reminders ADD COLUMN repeat_interval_minutes INTEGER NOT NULL DEFAULT 0;
ALTER TABLE reminders ADD COLUMN last_fired_at TEXT;

CREATE TABLE IF NOT EXISTS notification_log (
    id          TEXT PRIMARY KEY NOT NULL,
    reminder_id TEXT,
    task_id     TEXT REFERENCES tasks(id) ON DELETE SET NULL,
    title       TEXT NOT NULL,
    body        TEXT NOT NULL DEFAULT '',
    fired_at    TEXT NOT NULL DEFAULT (datetime('now')),
    action      TEXT NOT NULL DEFAULT 'shown'
);

CREATE INDEX IF NOT EXISTS idx_tasks_due_date ON tasks(due_date);
CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
CREATE INDEX IF NOT EXISTS idx_reminders_status_time ON reminders(status, trigger_time);
CREATE INDEX IF NOT EXISTS idx_subtasks_task_id ON subtasks(task_id);
CREATE INDEX IF NOT EXISTS idx_notification_log_fired_at ON notification_log(fired_at DESC);
"#;

/// Ordered `(target_version, sql)` pairs. Append entries for new phases and
/// never edit a migration that has already shipped.
fn migrations() -> &'static [(u32, &'static str)] {
    &[(1, MIGRATION_1), (2, MIGRATION_2), (3, MIGRATION_3)]
}

/// Reads the schema version recorded in the database file.
pub fn current_version(conn: &Connection) -> Result<u32, String> {
    conn.query_row("PRAGMA user_version", [], |row| row.get::<_, i64>(0))
        .map(|version| version as u32)
        .map_err(|e| e.to_string())
}

/// Applies every pending migration in order and returns the resulting version.
///
/// Refuses to touch a database written by a newer Tasque build so an older
/// binary can never corrupt newer data.
pub fn run(conn: &mut Connection) -> Result<u32, String> {
    let mut version = current_version(conn)?;

    if version > SCHEMA_VERSION {
        return Err(format!(
            "database schema v{version} is newer than the supported version v{SCHEMA_VERSION}"
        ));
    }

    for (target, sql) in migrations() {
        if *target > version {
            let tx = conn.transaction().map_err(|e| e.to_string())?;
            tx.execute_batch(sql).map_err(|e| e.to_string())?;
            tx.pragma_update(None, "user_version", *target as i64)
                .map_err(|e| e.to_string())?;
            tx.commit().map_err(|e| e.to_string())?;
            version = *target;
        }
    }

    Ok(version)
}
