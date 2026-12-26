use serde::Deserialize;
use tauri::State;
use uuid::Uuid;

use crate::schedule::{
    delete_schedule_block, insert_schedule_block, list_schedule_blocks, update_schedule_block,
    ScheduleBlock, ScheduleBlockType,
};
use crate::state::AppState;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateScheduleBlockInput {
    pub day_of_week: i32,
    pub start_time: String,
    pub end_time: String,
    pub title: String,
    pub topic: Option<String>,
    pub block_type: Option<String>,
    pub color: Option<String>,
    pub location: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateScheduleBlockInput {
    pub id: String,
    pub day_of_week: i32,
    pub start_time: String,
    pub end_time: String,
    pub title: String,
    pub topic: String,
    pub block_type: String,
    pub color: String,
    pub location: String,
}

fn parse_block_type(raw: &str) -> ScheduleBlockType {
    match raw {
        "work" => ScheduleBlockType::Work,
        "focus" => ScheduleBlockType::Focus,
        "break" => ScheduleBlockType::Break,
        "other" => ScheduleBlockType::Other,
        _ => ScheduleBlockType::Study,
    }
}

#[tauri::command]
pub fn create_schedule_block_command(
    state: State<'_, AppState>,
    input: CreateScheduleBlockInput,
) -> Result<ScheduleBlock, String> {
    let conn = state.db.lock().map_err(|_| "database lock is poisoned".to_string())?;
    let block = ScheduleBlock {
        id: Uuid::new_v4().to_string(),
        day_of_week: input.day_of_week.clamp(1, 7),
        start_time: input.start_time,
        end_time: input.end_time,
        title: input.title,
        topic: input.topic.unwrap_or_default(),
        block_type: parse_block_type(input.block_type.as_deref().unwrap_or("study")),
        color: input.color.unwrap_or_else(|| "#4f46e5".to_string()),
        location: input.location.unwrap_or_default(),
        created_at: chrono::Utc::now().to_rfc3339(),
    };
    insert_schedule_block(&conn, &block).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn update_schedule_block_command(
    state: State<'_, AppState>,
    input: UpdateScheduleBlockInput,
) -> Result<ScheduleBlock, String> {
    let conn = state.db.lock().map_err(|_| "database lock is poisoned".to_string())?;
    let block = ScheduleBlock {
        id: input.id,
        day_of_week: input.day_of_week.clamp(1, 7),
        start_time: input.start_time,
        end_time: input.end_time,
        title: input.title,
        topic: input.topic,
        block_type: parse_block_type(&input.block_type),
        color: input.color,
        location: input.location,
        created_at: String::new(),
    };
    update_schedule_block(&conn, &block).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn delete_schedule_block_command(state: State<'_, AppState>, id: String) -> Result<(), String> {
    let conn = state.db.lock().map_err(|_| "database lock is poisoned".to_string())?;
    delete_schedule_block(&conn, &id).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn list_schedule_blocks_command(
    state: State<'_, AppState>,
) -> Result<Vec<ScheduleBlock>, String> {
    let conn = state.db.lock().map_err(|_| "database lock is poisoned".to_string())?;
    list_schedule_blocks(&conn).map_err(|e| e.to_string())
}
