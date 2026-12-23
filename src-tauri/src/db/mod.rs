//! SQLite access layer for Tasque.
//!
//! Every feature module owns its own tables but shares the single connection
//! held by [`crate::state::AppState`]. Connections are always configured here
//! so pragmas such as `foreign_keys` (per-connection in SQLite) never drift.

use std::path::Path;

use rusqlite::Connection;

pub mod migrations;

/// Opens (creating it when missing) the SQLite file at `path`, applies the
/// connection pragmas and runs every pending migration.
pub fn open(path: &Path) -> Result<Connection, String> {
    let mut conn = Connection::open(path).map_err(|e| e.to_string())?;
    configure(&conn).map_err(|e| e.to_string())?;
    migrations::run(&mut conn)?;
    Ok(conn)
}

/// Pragmas that must be set on every fresh connection.
fn configure(conn: &Connection) -> rusqlite::Result<()> {
    conn.execute_batch(
        "PRAGMA foreign_keys = ON;
         PRAGMA journal_mode = WAL;
         PRAGMA synchronous = NORMAL;
         PRAGMA busy_timeout = 5000;",
    )
}

/// Fully migrated in-memory database used by the unit tests.
#[cfg(test)]
pub fn open_in_memory() -> Connection {
    let mut conn = Connection::open_in_memory().expect("open in-memory database");
    configure(&conn).expect("configure in-memory database");
    migrations::run(&mut conn).expect("migrate in-memory database");
    conn
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn migrations_advance_to_the_current_version() {
        let mut conn = Connection::open_in_memory().unwrap();
        let version = migrations::run(&mut conn).unwrap();
        assert_eq!(version, migrations::SCHEMA_VERSION);
        assert_eq!(
            migrations::current_version(&conn).unwrap(),
            migrations::SCHEMA_VERSION
        );
    }

    #[test]
    fn migrations_are_idempotent() {
        let mut conn = Connection::open_in_memory().unwrap();
        migrations::run(&mut conn).unwrap();
        migrations::run(&mut conn).unwrap();
        assert_eq!(
            migrations::current_version(&conn).unwrap(),
            migrations::SCHEMA_VERSION
        );
    }

    #[test]
    fn rejects_a_database_written_by_a_newer_schema() {
        let mut conn = Connection::open_in_memory().unwrap();
        conn.pragma_update(None, "user_version", 999_i64).unwrap();
        let error = migrations::run(&mut conn).unwrap_err();
        assert!(error.contains("newer"), "unexpected error: {error}");
    }

    #[test]
    fn settings_table_exists_after_migration() {
        let conn = open_in_memory();
        let count: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name = 'settings'",
                [],
                |row| row.get(0),
            )
            .unwrap();
        assert_eq!(count, 1);
    }
}
