use std::path::PathBuf;
use std::sync::Mutex;

use rusqlite::Connection;

/// Process-wide state shared by every Tauri command.
pub struct AppState {
    /// Single SQLite connection. SQLite access is synchronous, so commands
    /// serialize through this mutex and hold it for the shortest time possible.
    pub db: Mutex<Connection>,
    /// Absolute path of the SQLite file inside the per-user app data directory.
    pub db_path: PathBuf,
}
