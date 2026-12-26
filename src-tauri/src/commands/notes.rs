use serde::Deserialize;
use tauri::State;
use uuid::Uuid;

use crate::notes::{
    delete_folder, delete_note, get_note, get_or_create_daily_note, insert_folder, insert_note,
    list_backlinks, list_folders, list_notes, search_notes, update_note, Note, NoteFolder,
    NoteSummary,
};
use crate::state::AppState;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateFolderInput {
    pub name: String,
    pub parent_id: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateNoteInput {
    pub folder_id: Option<String>,
    pub title: String,
    pub content: Option<String>,
    pub tags: Option<Vec<String>>,
    pub is_daily: Option<bool>,
    pub daily_date: Option<String>,
    pub linked_task_ids: Option<Vec<String>>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateNoteInput {
    pub id: String,
    pub folder_id: Option<String>,
    pub clear_folder: Option<bool>,
    pub title: Option<String>,
    pub content: Option<String>,
    pub tags: Option<Vec<String>>,
    pub linked_task_ids: Option<Vec<String>>,
}

#[tauri::command]
pub fn create_note_folder_command(
    state: State<'_, AppState>,
    input: CreateFolderInput,
) -> Result<NoteFolder, String> {
    let conn = state.db.lock().map_err(|_| "database lock is poisoned".to_string())?;
    let folder = NoteFolder {
        id: Uuid::new_v4().to_string(),
        name: input.name,
        parent_id: input.parent_id,
        created_at: chrono::Utc::now().to_rfc3339(),
    };
    insert_folder(&conn, &folder).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn list_note_folders_command(state: State<'_, AppState>) -> Result<Vec<NoteFolder>, String> {
    let conn = state.db.lock().map_err(|_| "database lock is poisoned".to_string())?;
    list_folders(&conn).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn delete_note_folder_command(state: State<'_, AppState>, id: String) -> Result<(), String> {
    let conn = state.db.lock().map_err(|_| "database lock is poisoned".to_string())?;
    delete_folder(&conn, &id).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn create_note_command(state: State<'_, AppState>, input: CreateNoteInput) -> Result<Note, String> {
    let conn = state.db.lock().map_err(|_| "database lock is poisoned".to_string())?;
    let now = chrono::Utc::now().to_rfc3339();
    let note = Note {
        id: Uuid::new_v4().to_string(),
        folder_id: input.folder_id,
        title: input.title,
        content: input.content.unwrap_or_default(),
        tags: input.tags.unwrap_or_default(),
        is_daily: input.is_daily.unwrap_or(false),
        daily_date: input.daily_date,
        attachments: vec![],
        linked_task_ids: input.linked_task_ids.unwrap_or_default(),
        created_at: now.clone(),
        updated_at: now,
    };
    insert_note(&conn, &note).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn list_notes_command(state: State<'_, AppState>) -> Result<Vec<Note>, String> {
    let conn = state.db.lock().map_err(|_| "database lock is poisoned".to_string())?;
    list_notes(&conn).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn update_note_command(state: State<'_, AppState>, input: UpdateNoteInput) -> Result<Note, String> {
    let conn = state.db.lock().map_err(|_| "database lock is poisoned".to_string())?;
    let mut existing = get_note(&conn, &input.id)
        .map_err(|e| e.to_string())?
        .ok_or_else(|| format!("note not found: {}", input.id))?;

    if input.clear_folder.unwrap_or(false) {
        existing.folder_id = None;
    } else if let Some(fid) = input.folder_id {
        existing.folder_id = Some(fid);
    }
    if let Some(title) = input.title {
        existing.title = title;
    }
    if let Some(content) = input.content {
        existing.content = content;
    }
    if let Some(tags) = input.tags {
        existing.tags = tags;
    }
    if let Some(linked) = input.linked_task_ids {
        existing.linked_task_ids = linked;
    }
    existing.updated_at = chrono::Utc::now().to_rfc3339();

    update_note(&conn, &existing).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn delete_note_command(state: State<'_, AppState>, id: String) -> Result<(), String> {
    let conn = state.db.lock().map_err(|_| "database lock is poisoned".to_string())?;
    delete_note(&conn, &id).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn get_or_create_daily_note_command(
    state: State<'_, AppState>,
    date_iso: String,
) -> Result<Note, String> {
    let conn = state.db.lock().map_err(|_| "database lock is poisoned".to_string())?;
    get_or_create_daily_note(&conn, &date_iso).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn search_notes_command(state: State<'_, AppState>, query: String) -> Result<Vec<Note>, String> {
    let conn = state.db.lock().map_err(|_| "database lock is poisoned".to_string())?;
    search_notes(&conn, &query).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn list_note_backlinks_command(
    state: State<'_, AppState>,
    note_id: String,
) -> Result<Vec<NoteSummary>, String> {
    let conn = state.db.lock().map_err(|_| "database lock is poisoned".to_string())?;
    list_backlinks(&conn, &note_id).map_err(|e| e.to_string())
}
