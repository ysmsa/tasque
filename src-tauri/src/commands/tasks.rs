//! Tauri command handlers for task management.
//!
//! Each command serializes through the single `AppState` database mutex and
//! delegates to the persistence layer in `crate::task`.

use std::collections::HashMap;

use serde::{Deserialize, Serialize};
use tauri::State;
use uuid::Uuid;

use crate::state::AppState;
use crate::task::{
    clear_notification_log, delete_category, delete_recurrence_rule, delete_reminder,
    delete_subtask, delete_tag, insert_category, insert_notification_log, insert_recurrence_rule,
    insert_reminder, insert_subtask, insert_tag, insert_task, list_all_reminders,
    list_all_task_tag_links, list_categories, list_notification_log, list_recurrence_rules,
    list_reminders, list_subtasks, list_tags, list_task_tag_ids, list_tasks,
    spawn_next_recurrence_if_needed, snooze_reminder, dismiss_reminder, toggle_subtask,
    update_category, update_recurrence_rule, update_subtask, update_tag, update_task,
    Category, NotificationLogEntry, Priority, RecurrenceFrequency, RecurrenceRule, Reminder,
    ReminderChannel, ReminderStatus, ReminderTriggerType, Subtask, Tag, Task, TaskStatus,
};

/// Wrapper so a command can return either a single item or a list.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TaskListResponse {
    pub tasks: Vec<Task>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateTaskInput {
    pub id: String,
    pub title: String,
    pub description: Option<String>,
    pub start_date: Option<String>,
    pub due_date: Option<String>,
    pub start_time: Option<String>,
    pub end_time: Option<String>,
    pub priority: Option<String>,
    pub category_id: Option<String>,
    pub status: Option<String>,
    pub estimated_duration: Option<i64>,
    pub actual_duration: Option<i64>,
    pub attachments: Option<Vec<String>>,
    pub linked_note_ids: Option<Vec<String>>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateTaskInput {
    pub id: String,
    pub title: Option<String>,
    pub description: Option<String>,
    pub start_date: Option<String>,
    pub due_date: Option<String>,
    pub start_time: Option<String>,
    pub end_time: Option<String>,
    pub priority: Option<String>,
    pub category_id: Option<String>,
    pub status: Option<String>,
    pub estimated_duration: Option<i64>,
    pub actual_duration: Option<i64>,
    pub attachments: Option<Vec<String>>,
    pub linked_note_ids: Option<Vec<String>>,
}

fn new_id() -> String {
    Uuid::new_v4().to_string()
}

#[tauri::command]
pub fn create_task(state: State<'_, AppState>, input: CreateTaskInput) -> Result<Task, String> {
    let conn = state
        .db
        .lock()
        .map_err(|_| "database lock is poisoned".to_string())?;

    let task = Task {
        id: input.id,
        title: input.title,
        description: input.description.unwrap_or_default(),
        start_date: input.start_date,
        due_date: input.due_date,
        start_time: input.start_time,
        end_time: input.end_time,
        priority: input
            .priority
            .as_deref()
            .map(|p| match p {
                "low" => Priority::Low,
                "high" => Priority::High,
                "critical" => Priority::Critical,
                _ => Priority::Medium,
            })
            .unwrap_or_default(),
        category_id: input.category_id,
        status: input
            .status
            .as_deref()
            .map(|s| match s {
                "todo" => TaskStatus::Todo,
                "in_progress" => TaskStatus::InProgress,
                "completed" => TaskStatus::Completed,
                _ => TaskStatus::Archived,
            })
            .unwrap_or_default(),
        estimated_duration: input.estimated_duration.unwrap_or(0),
        actual_duration: input.actual_duration.unwrap_or(0),
        attachments: input.attachments.unwrap_or_default(),
        linked_note_ids: input.linked_note_ids.unwrap_or_default(),
        created_at: chrono::Utc::now().to_rfc3339(),
        updated_at: chrono::Utc::now().to_rfc3339(),
    };

    insert_task(&conn, &task).map_err(|e| e.to_string())?;
    Ok(task)
}

#[tauri::command]
pub fn get_task_command(state: State<'_, AppState>, id: String) -> Result<Option<Task>, String> {
    let conn = state
        .db
        .lock()
        .map_err(|_| "database lock is poisoned".to_string())?;
    crate::task::get_task(&conn, &id).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn list_tasks_command(
    state: State<'_, AppState>,
    include_archived: Option<bool>,
) -> Result<TaskListResponse, String> {
    let conn = state
        .db
        .lock()
        .map_err(|_| "database lock is poisoned".to_string())?;
    let tasks = list_tasks(&conn, include_archived.unwrap_or(false))
        .map_err(|e| e.to_string())?;
    Ok(TaskListResponse { tasks })
}

#[tauri::command]
pub fn update_task_command(
    state: State<'_, AppState>,
    input: UpdateTaskInput,
) -> Result<Task, String> {
    let conn = state
        .db
        .lock()
        .map_err(|_| "database lock is poisoned".to_string())?;

    let mut existing = crate::task::get_task(&conn, &input.id)
        .map_err(|e| e.to_string())?
        .ok_or_else(|| format!("task not found: {}", input.id))?;
    let previous_status = existing.status;

    if let Some(v) = input.title {
        existing.title = v;
    }
    if let Some(v) = input.description {
        existing.description = v;
    }
    if let Some(v) = input.start_date {
        existing.start_date = Some(v);
    }
    if let Some(v) = input.due_date {
        existing.due_date = Some(v);
    }
    if let Some(v) = input.start_time {
        existing.start_time = Some(v);
    }
    if let Some(v) = input.end_time {
        existing.end_time = Some(v);
    }
    if let Some(v) = input.priority {
        existing.priority = match v.as_str() {
            "low" => Priority::Low,
            "high" => Priority::High,
            "critical" => Priority::Critical,
            _ => Priority::Medium,
        };
    }
    if let Some(v) = input.category_id {
        existing.category_id = Some(v);
    }
    if let Some(v) = input.status {
        existing.status = match v.as_str() {
            "todo" => TaskStatus::Todo,
            "in_progress" => TaskStatus::InProgress,
            "completed" => TaskStatus::Completed,
            _ => TaskStatus::Archived,
        };
    }
    if let Some(v) = input.estimated_duration {
        existing.estimated_duration = v;
    }
    if let Some(v) = input.actual_duration {
        existing.actual_duration = v;
    }
    if let Some(v) = input.attachments {
        existing.attachments = v;
    }
    if let Some(v) = input.linked_note_ids {
        existing.linked_note_ids = v;
    }
    existing.updated_at = chrono::Utc::now().to_rfc3339();

    update_task(&conn, &existing).map_err(|e| e.to_string())?;
    if previous_status != TaskStatus::Completed && existing.status == TaskStatus::Completed {
        let _ = spawn_next_recurrence_if_needed(&conn, &existing).map_err(|e| e.to_string())?;
    }
    Ok(existing)
}

#[tauri::command]
pub fn delete_task_command(state: State<'_, AppState>, id: String) -> Result<(), String> {
    let conn = state
        .db
        .lock()
        .map_err(|_| "database lock is poisoned".to_string())?;
    crate::task::delete_task(&conn, &id).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn create_subtask(
    state: State<'_, AppState>,
    input: CreateSubtaskInput,
) -> Result<Subtask, String> {
    let conn = state
        .db
        .lock()
        .map_err(|_| "database lock is poisoned".to_string())?;

    let subtask = Subtask {
        id: input.id.unwrap_or_else(new_id),
        task_id: input.task_id,
        title: input.title,
        completed: input.completed.unwrap_or(false),
        order_index: input.order_index.unwrap_or(0),
        created_at: chrono::Utc::now().to_rfc3339(),
    };

    insert_subtask(&conn, &subtask).map_err(|e| e.to_string())?;
    Ok(subtask)
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateSubtaskInput {
    pub id: Option<String>,
    pub task_id: String,
    pub title: String,
    pub completed: Option<bool>,
    pub order_index: Option<i32>,
}

#[tauri::command]
pub fn list_subtasks_command(
    state: State<'_, AppState>,
    task_id: String,
) -> Result<Vec<Subtask>, String> {
    let conn = state
        .db
        .lock()
        .map_err(|_| "database lock is poisoned".to_string())?;
    list_subtasks(&conn, &task_id).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn toggle_subtask_command(
    state: State<'_, AppState>,
    id: String,
    completed: bool,
) -> Result<(), String> {
    let conn = state
        .db
        .lock()
        .map_err(|_| "database lock is poisoned".to_string())?;
    toggle_subtask(&conn, &id, completed).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn create_category(
    state: State<'_, AppState>,
    input: CreateCategoryInput,
) -> Result<Category, String> {
    let conn = state
        .db
        .lock()
        .map_err(|_| "database lock is poisoned".to_string())?;

    let category = Category {
        id: input.id.unwrap_or_else(new_id),
        name: input.name,
        color: input.color.unwrap_or_else(|| "#4f46e5".to_string()),
        created_at: chrono::Utc::now().to_rfc3339(),
    };

    insert_category(&conn, &category).map_err(|e| e.to_string())?;
    Ok(category)
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateCategoryInput {
    pub id: Option<String>,
    pub name: String,
    pub color: Option<String>,
}

#[tauri::command]
pub fn list_categories_command(state: State<'_, AppState>) -> Result<Vec<Category>, String> {
    let conn = state
        .db
        .lock()
        .map_err(|_| "database lock is poisoned".to_string())?;
    list_categories(&conn).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn create_tag(state: State<'_, AppState>, input: CreateTagInput) -> Result<Tag, String> {
    let conn = state
        .db
        .lock()
        .map_err(|_| "database lock is poisoned".to_string())?;

    let tag = Tag {
        id: input.id.unwrap_or_else(new_id),
        name: input.name,
        color: input.color.unwrap_or_else(|| "#0e7490".to_string()),
        created_at: chrono::Utc::now().to_rfc3339(),
    };

    insert_tag(&conn, &tag).map_err(|e| e.to_string())?;
    Ok(tag)
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateTagInput {
    pub id: Option<String>,
    pub name: String,
    pub color: Option<String>,
}

#[tauri::command]
pub fn list_tags_command(state: State<'_, AppState>) -> Result<Vec<Tag>, String> {
    let conn = state
        .db
        .lock()
        .map_err(|_| "database lock is poisoned".to_string())?;
    list_tags(&conn).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn tag_task_command(
    state: State<'_, AppState>,
    task_id: String,
    tag_id: String,
) -> Result<(), String> {
    let conn = state
        .db
        .lock()
        .map_err(|_| "database lock is poisoned".to_string())?;
    crate::task::tag_task(&conn, &task_id, &tag_id).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn untag_task_command(
    state: State<'_, AppState>,
    task_id: String,
    tag_id: String,
) -> Result<(), String> {
    let conn = state
        .db
        .lock()
        .map_err(|_| "database lock is poisoned".to_string())?;
    crate::task::untag_task(&conn, &task_id, &tag_id).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn list_task_tag_ids_command(
    state: State<'_, AppState>,
    task_id: String,
) -> Result<Vec<String>, String> {
    let conn = state
        .db
        .lock()
        .map_err(|_| "database lock is poisoned".to_string())?;
    list_task_tag_ids(&conn, &task_id).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn create_reminder(
    state: State<'_, AppState>,
    input: CreateReminderInput,
) -> Result<Reminder, String> {
    let conn = state
        .db
        .lock()
        .map_err(|_| "database lock is poisoned".to_string())?;

    let reminder = Reminder {
        id: input.id.unwrap_or_else(new_id),
        task_id: input.task_id,
        trigger_type: match input.trigger_type.as_deref().unwrap_or("datetime") {
            "interval" => ReminderTriggerType::Interval,
            "app_start" => ReminderTriggerType::AppStart,
            "app_open" => ReminderTriggerType::AppOpen,
            "app_close" => ReminderTriggerType::AppClose,
            "task_done" => ReminderTriggerType::TaskDone,
            _ => ReminderTriggerType::DateTime,
        },
        trigger_time: input.trigger_time,
        snooze_until: input.snooze_until,
        status: ReminderStatus::Pending,
        channel: match input.channel.as_deref().unwrap_or("toast") {
            "modal" => ReminderChannel::Modal,
            "sound" => ReminderChannel::Sound,
            "fullscreen" => ReminderChannel::Fullscreen,
            _ => ReminderChannel::Toast,
        },
        repeat_interval_minutes: input.repeat_interval_minutes.unwrap_or(0),
        last_fired_at: None,
        created_at: chrono::Utc::now().to_rfc3339(),
    };

    insert_reminder(&conn, &reminder).map_err(|e| e.to_string())?;
    Ok(reminder)
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateReminderInput {
    pub id: Option<String>,
    pub task_id: String,
    pub trigger_type: Option<String>,
    pub trigger_time: String,
    pub snooze_until: Option<String>,
    pub channel: Option<String>,
    pub repeat_interval_minutes: Option<i32>,
}

#[tauri::command]
pub fn list_reminders_command(
    state: State<'_, AppState>,
    task_id: String,
) -> Result<Vec<Reminder>, String> {
    let conn = state
        .db
        .lock()
        .map_err(|_| "database lock is poisoned".to_string())?;
    list_reminders(&conn, &task_id).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn create_recurrence_rule(
    state: State<'_, AppState>,
    input: CreateRecurrenceRuleInput,
) -> Result<RecurrenceRule, String> {
    let conn = state
        .db
        .lock()
        .map_err(|_| "database lock is poisoned".to_string())?;

    let rule = RecurrenceRule {
        id: input.id.unwrap_or_else(new_id),
        task_id: input.task_id,
        frequency: match input.frequency.as_deref().unwrap_or("daily") {
            "weekly" => RecurrenceFrequency::Weekly,
            "monthly" => RecurrenceFrequency::Monthly,
            "yearly" => RecurrenceFrequency::Yearly,
            "minute" => RecurrenceFrequency::Minute,
            "hour" => RecurrenceFrequency::Hour,
            _ => RecurrenceFrequency::Daily,
        },
        interval: input.interval.unwrap_or(1),
        days_of_week: input.days_of_week.unwrap_or_default(),
        end_date: input.end_date,
        repeat_until_done: input.repeat_until_done.unwrap_or(false),
        created_at: chrono::Utc::now().to_rfc3339(),
    };

    insert_recurrence_rule(&conn, &rule).map_err(|e| e.to_string())?;
    Ok(rule)
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateRecurrenceRuleInput {
    pub id: Option<String>,
    pub task_id: String,
    pub frequency: Option<String>,
    pub interval: Option<i32>,
    pub days_of_week: Option<Vec<u32>>,
    pub end_date: Option<String>,
    pub repeat_until_done: Option<bool>,
}

#[tauri::command]
pub fn list_recurrence_rules_command(
    state: State<'_, AppState>,
    task_id: String,
) -> Result<Vec<RecurrenceRule>, String> {
    let conn = state
        .db
        .lock()
        .map_err(|_| "database lock is poisoned".to_string())?;
    list_recurrence_rules(&conn, &task_id).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn update_subtask_command(
    state: State<'_, AppState>,
    id: String,
    title: String,
    completed: bool,
    order_index: i32,
) -> Result<(), String> {
    let conn = state
        .db
        .lock()
        .map_err(|_| "database lock is poisoned".to_string())?;
    update_subtask(&conn, &id, &title, completed, order_index).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn delete_subtask_command(state: State<'_, AppState>, id: String) -> Result<(), String> {
    let conn = state
        .db
        .lock()
        .map_err(|_| "database lock is poisoned".to_string())?;
    delete_subtask(&conn, &id).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn update_category_command(
    state: State<'_, AppState>,
    id: String,
    name: String,
    color: String,
) -> Result<(), String> {
    let conn = state
        .db
        .lock()
        .map_err(|_| "database lock is poisoned".to_string())?;
    update_category(&conn, &id, &name, &color).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn delete_category_command(state: State<'_, AppState>, id: String) -> Result<(), String> {
    let conn = state
        .db
        .lock()
        .map_err(|_| "database lock is poisoned".to_string())?;
    delete_category(&conn, &id).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn update_tag_command(
    state: State<'_, AppState>,
    id: String,
    name: String,
    color: String,
) -> Result<(), String> {
    let conn = state
        .db
        .lock()
        .map_err(|_| "database lock is poisoned".to_string())?;
    update_tag(&conn, &id, &name, &color).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn delete_tag_command(state: State<'_, AppState>, id: String) -> Result<(), String> {
    let conn = state
        .db
        .lock()
        .map_err(|_| "database lock is poisoned".to_string())?;
    delete_tag(&conn, &id).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn list_all_task_tags_command(
    state: State<'_, AppState>,
) -> Result<HashMap<String, Vec<String>>, String> {
    let conn = state
        .db
        .lock()
        .map_err(|_| "database lock is poisoned".to_string())?;
    let links = list_all_task_tag_links(&conn).map_err(|e| e.to_string())?;
    let mut map: HashMap<String, Vec<String>> = HashMap::new();
    for (task_id, tag_id) in links {
        map.entry(task_id).or_default().push(tag_id);
    }
    Ok(map)
}

#[tauri::command]
pub fn list_all_reminders_command(state: State<'_, AppState>) -> Result<Vec<Reminder>, String> {
    let conn = state
        .db
        .lock()
        .map_err(|_| "database lock is poisoned".to_string())?;
    list_all_reminders(&conn).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn delete_reminder_command(state: State<'_, AppState>, id: String) -> Result<(), String> {
    let conn = state
        .db
        .lock()
        .map_err(|_| "database lock is poisoned".to_string())?;
    delete_reminder(&conn, &id).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn snooze_reminder_command(
    state: State<'_, AppState>,
    id: String,
    minutes: i64,
) -> Result<(), String> {
    let conn = state
        .db
        .lock()
        .map_err(|_| "database lock is poisoned".to_string())?;
    let until = (chrono::Utc::now() + chrono::Duration::minutes(minutes.max(1))).to_rfc3339();
    snooze_reminder(&conn, &id, &until).map_err(|e| e.to_string())?;
    let _ = insert_notification_log(
        &conn,
        &NotificationLogEntry {
            id: new_id(),
            reminder_id: Some(id),
            task_id: None,
            title: "Reminder snoozed".to_string(),
            body: format!("+{minutes}m"),
            fired_at: chrono::Utc::now().to_rfc3339(),
            action: "snoozed".to_string(),
        },
    );
    Ok(())
}

#[tauri::command]
pub fn dismiss_reminder_command(state: State<'_, AppState>, id: String) -> Result<(), String> {
    let conn = state
        .db
        .lock()
        .map_err(|_| "database lock is poisoned".to_string())?;
    dismiss_reminder(&conn, &id).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn list_notification_log_command(
    state: State<'_, AppState>,
    limit: Option<i64>,
) -> Result<Vec<NotificationLogEntry>, String> {
    let conn = state
        .db
        .lock()
        .map_err(|_| "database lock is poisoned".to_string())?;
    list_notification_log(&conn, limit.unwrap_or(50)).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn clear_notification_log_command(state: State<'_, AppState>) -> Result<(), String> {
    let conn = state
        .db
        .lock()
        .map_err(|_| "database lock is poisoned".to_string())?;
    clear_notification_log(&conn).map_err(|e| e.to_string())?;
    Ok(())
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateRecurrenceRuleInput {
    pub id: String,
    pub task_id: String,
    pub frequency: String,
    pub interval: i32,
    pub days_of_week: Vec<u32>,
    pub end_date: Option<String>,
    pub repeat_until_done: bool,
}

#[tauri::command]
pub fn update_recurrence_rule_command(
    state: State<'_, AppState>,
    input: UpdateRecurrenceRuleInput,
) -> Result<(), String> {
    let conn = state
        .db
        .lock()
        .map_err(|_| "database lock is poisoned".to_string())?;
    let rule = RecurrenceRule {
        id: input.id,
        task_id: input.task_id,
        frequency: match input.frequency.as_str() {
            "weekly" => RecurrenceFrequency::Weekly,
            "monthly" => RecurrenceFrequency::Monthly,
            "yearly" => RecurrenceFrequency::Yearly,
            "minute" => RecurrenceFrequency::Minute,
            "hour" => RecurrenceFrequency::Hour,
            _ => RecurrenceFrequency::Daily,
        },
        interval: input.interval.max(1),
        days_of_week: input.days_of_week,
        end_date: input.end_date,
        repeat_until_done: input.repeat_until_done,
        created_at: String::new(),
    };
    update_recurrence_rule(&conn, &rule).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn delete_recurrence_rule_command(state: State<'_, AppState>, id: String) -> Result<(), String> {
    let conn = state
        .db
        .lock()
        .map_err(|_| "database lock is poisoned".to_string())?;
    delete_recurrence_rule(&conn, &id).map_err(|e| e.to_string())?;
    Ok(())
}
