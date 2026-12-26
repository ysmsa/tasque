use serde::Deserialize;
use tauri::State;
use uuid::Uuid;

use crate::habits::{
    delete_habit, insert_habit, list_habits_with_stats, update_habit, upsert_habit_log, Habit,
    HabitFrequency, HabitLog, HabitWithStats,
};
use crate::state::AppState;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateHabitInput {
    pub name: String,
    pub description: Option<String>,
    pub color: Option<String>,
    pub frequency: Option<String>,
    pub target_per_period: Option<i32>,
    pub unit: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateHabitInput {
    pub id: String,
    pub name: String,
    pub description: String,
    pub color: String,
    pub frequency: String,
    pub target_per_period: i32,
    pub unit: String,
    pub archived: bool,
}

#[tauri::command]
pub fn create_habit_command(
    state: State<'_, AppState>,
    input: CreateHabitInput,
) -> Result<Habit, String> {
    let conn = state.db.lock().map_err(|_| "database lock is poisoned".to_string())?;
    let habit = Habit {
        id: Uuid::new_v4().to_string(),
        name: input.name,
        description: input.description.unwrap_or_default(),
        color: input.color.unwrap_or_else(|| "#4f46e5".to_string()),
        frequency: match input.frequency.as_deref() {
            Some("weekly") => HabitFrequency::Weekly,
            _ => HabitFrequency::Daily,
        },
        target_per_period: input.target_per_period.unwrap_or(1).max(1),
        unit: input.unit.unwrap_or_default(),
        archived: false,
        created_at: chrono::Utc::now().to_rfc3339(),
    };
    insert_habit(&conn, &habit).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn update_habit_command(
    state: State<'_, AppState>,
    input: UpdateHabitInput,
) -> Result<Habit, String> {
    let conn = state.db.lock().map_err(|_| "database lock is poisoned".to_string())?;
    let habit = Habit {
        id: input.id,
        name: input.name,
        description: input.description,
        color: input.color,
        frequency: match input.frequency.as_str() {
            "weekly" => HabitFrequency::Weekly,
            _ => HabitFrequency::Daily,
        },
        target_per_period: input.target_per_period.max(1),
        unit: input.unit,
        archived: input.archived,
        created_at: String::new(),
    };
    update_habit(&conn, &habit).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn delete_habit_command(state: State<'_, AppState>, id: String) -> Result<(), String> {
    let conn = state.db.lock().map_err(|_| "database lock is poisoned".to_string())?;
    delete_habit(&conn, &id).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn list_habits_command(
    state: State<'_, AppState>,
    include_archived: Option<bool>,
    today_iso: String,
) -> Result<Vec<HabitWithStats>, String> {
    let conn = state.db.lock().map_err(|_| "database lock is poisoned".to_string())?;
    list_habits_with_stats(&conn, include_archived.unwrap_or(false), &today_iso)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn log_habit_command(
    state: State<'_, AppState>,
    habit_id: String,
    log_date: String,
    count: i32,
    note: Option<String>,
) -> Result<HabitLog, String> {
    let conn = state.db.lock().map_err(|_| "database lock is poisoned".to_string())?;
    upsert_habit_log(&conn, &habit_id, &log_date, count, note.as_deref().unwrap_or(""))
        .map_err(|e| e.to_string())
}
