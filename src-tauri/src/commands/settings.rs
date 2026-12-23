use tauri::State;

use crate::settings::AppSettings;
use crate::state::AppState;

#[tauri::command]
pub fn get_settings(state: State<'_, AppState>) -> Result<AppSettings, String> {
    let conn = state
        .db
        .lock()
        .map_err(|_| "database lock is poisoned".to_string())?;
    Ok(crate::settings::load(&conn))
}

#[tauri::command]
pub fn update_settings(
    state: State<'_, AppState>,
    settings: AppSettings,
) -> Result<AppSettings, String> {
    let mut conn = state
        .db
        .lock()
        .map_err(|_| "database lock is poisoned".to_string())?;

    crate::settings::save(&mut conn, &settings).map_err(|e| e.to_string())?;
    Ok(crate::settings::load(&conn))
}
