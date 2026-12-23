//! Task management models and persistence layer.
//!
//! Mirrors the Phase 2 data model: tasks, subtasks, categories, tags,
//! reminders and recurrence rules. All timestamps are ISO-8601 TEXT.

use rusqlite::{Connection, OptionalExtension};
use serde::{Deserialize, Serialize};

/// Priority of a task.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "lowercase")]
pub enum Priority {
    Low,
    #[default]
    Medium,
    High,
    Critical,
}

/// Status of a task.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "snake_case")]
pub enum TaskStatus {
    #[default]
    Todo,
    InProgress,
    Completed,
    Archived,
}

/// Frequency of a recurrence rule.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "lowercase")]
pub enum RecurrenceFrequency {
    #[default]
    Daily,
    Weekly,
    Monthly,
    Yearly,
    Minute,
    Hour,
}

/// Trigger type of a reminder.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "snake_case")]
pub enum ReminderTriggerType {
    #[default]
    DateTime,
    Interval,
    AppStart,
    AppOpen,
    AppClose,
    TaskDone,
}

/// Status of a reminder.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "lowercase")]
pub enum ReminderStatus {
    #[default]
    Pending,
    Fired,
    Snoozed,
    Dismissed,
}

/// A top-level task.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct Task {
    pub id: String,
    pub title: String,
    pub description: String,
    pub start_date: Option<String>,
    pub due_date: Option<String>,
    pub start_time: Option<String>,
    pub end_time: Option<String>,
    pub priority: Priority,
    pub category_id: Option<String>,
    pub status: TaskStatus,
    pub estimated_duration: i64,
    pub actual_duration: i64,
    pub attachments: Vec<String>,
    pub linked_note_ids: Vec<String>,
    pub created_at: String,
    pub updated_at: String,
}

/// A subtask belonging to a task.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct Subtask {
    pub id: String,
    pub task_id: String,
    pub title: String,
    pub completed: bool,
    pub order_index: i32,
    pub created_at: String,
}

/// A user-defined category.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct Category {
    pub id: String,
    pub name: String,
    pub color: String,
    pub created_at: String,
}

/// A user-defined tag.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct Tag {
    pub id: String,
    pub name: String,
    pub color: String,
    pub created_at: String,
}

/// Notification channel of a reminder.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "lowercase")]
pub enum ReminderChannel {
    #[default]
    Toast,
    Modal,
    Sound,
    Fullscreen,
}

/// A reminder attached to a task.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct Reminder {
    pub id: String,
    pub task_id: String,
    pub trigger_type: ReminderTriggerType,
    pub trigger_time: String,
    pub snooze_until: Option<String>,
    pub status: ReminderStatus,
    pub channel: ReminderChannel,
    pub repeat_interval_minutes: i32,
    pub last_fired_at: Option<String>,
    pub created_at: String,
}

/// A fired reminder log entry.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct NotificationLogEntry {
    pub id: String,
    pub reminder_id: Option<String>,
    pub task_id: Option<String>,
    pub title: String,
    pub body: String,
    pub fired_at: String,
    pub action: String,
}

/// A recurrence rule attached to a task.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct RecurrenceRule {
    pub id: String,
    pub task_id: String,
    pub frequency: RecurrenceFrequency,
    pub interval: i32,
    pub days_of_week: Vec<u32>,
    pub end_date: Option<String>,
    pub repeat_until_done: bool,
    pub created_at: String,
}

fn priority_key(p: Priority) -> &'static str {
    match p {
        Priority::Low => "low",
        Priority::Medium => "medium",
        Priority::High => "high",
        Priority::Critical => "critical",
    }
}

fn priority_from_key(raw: &str) -> Priority {
    match raw {
        "low" => Priority::Low,
        "high" => Priority::High,
        "critical" => Priority::Critical,
        _ => Priority::Medium,
    }
}

fn status_key(s: TaskStatus) -> &'static str {
    match s {
        TaskStatus::Todo => "todo",
        TaskStatus::InProgress => "in_progress",
        TaskStatus::Completed => "completed",
        TaskStatus::Archived => "archived",
    }
}

fn status_from_key(raw: &str) -> TaskStatus {
    match raw {
        "todo" => TaskStatus::Todo,
        "in_progress" => TaskStatus::InProgress,
        "completed" => TaskStatus::Completed,
        _ => TaskStatus::Archived,
    }
}

fn frequency_key(f: RecurrenceFrequency) -> &'static str {
    match f {
        RecurrenceFrequency::Daily => "daily",
        RecurrenceFrequency::Weekly => "weekly",
        RecurrenceFrequency::Monthly => "monthly",
        RecurrenceFrequency::Yearly => "yearly",
        RecurrenceFrequency::Minute => "minute",
        RecurrenceFrequency::Hour => "hour",
    }
}

fn frequency_from_key(raw: &str) -> RecurrenceFrequency {
    match raw {
        "daily" => RecurrenceFrequency::Daily,
        "weekly" => RecurrenceFrequency::Weekly,
        "monthly" => RecurrenceFrequency::Monthly,
        "yearly" => RecurrenceFrequency::Yearly,
        "minute" => RecurrenceFrequency::Minute,
        _ => RecurrenceFrequency::Hour,
    }
}

fn trigger_type_key(t: ReminderTriggerType) -> &'static str {
    match t {
        ReminderTriggerType::DateTime => "datetime",
        ReminderTriggerType::Interval => "interval",
        ReminderTriggerType::AppStart => "app_start",
        ReminderTriggerType::AppOpen => "app_open",
        ReminderTriggerType::AppClose => "app_close",
        ReminderTriggerType::TaskDone => "task_done",
    }
}

fn trigger_type_from_key(raw: &str) -> ReminderTriggerType {
    match raw {
        "interval" => ReminderTriggerType::Interval,
        "app_start" => ReminderTriggerType::AppStart,
        "app_open" => ReminderTriggerType::AppOpen,
        "app_close" => ReminderTriggerType::AppClose,
        "task_done" => ReminderTriggerType::TaskDone,
        _ => ReminderTriggerType::DateTime,
    }
}

fn reminder_status_key(s: ReminderStatus) -> &'static str {
    match s {
        ReminderStatus::Pending => "pending",
        ReminderStatus::Fired => "fired",
        ReminderStatus::Snoozed => "snoozed",
        ReminderStatus::Dismissed => "dismissed",
    }
}

fn reminder_status_from_key(raw: &str) -> ReminderStatus {
    match raw {
        "fired" => ReminderStatus::Fired,
        "snoozed" => ReminderStatus::Snoozed,
        "dismissed" => ReminderStatus::Dismissed,
        _ => ReminderStatus::Pending,
    }
}

pub fn reminder_channel_key(c: ReminderChannel) -> &'static str {
    match c {
        ReminderChannel::Toast => "toast",
        ReminderChannel::Modal => "modal",
        ReminderChannel::Sound => "sound",
        ReminderChannel::Fullscreen => "fullscreen",
    }
}

pub fn reminder_channel_from_key(raw: &str) -> ReminderChannel {
    match raw {
        "modal" => ReminderChannel::Modal,
        "sound" => ReminderChannel::Sound,
        "fullscreen" => ReminderChannel::Fullscreen,
        _ => ReminderChannel::Toast,
    }
}

/// Insert a new task. Returns the inserted task.
pub fn insert_task(conn: &Connection, task: &Task) -> rusqlite::Result<Task> {
    conn.execute(
        "INSERT INTO tasks (id, title, description, start_date, due_date, start_time, end_time,
             priority, category_id, status, estimated_duration, actual_duration,
             attachments, linked_note_ids, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16)",
        (
            &task.id,
            &task.title,
            &task.description,
            &task.start_date,
            &task.due_date,
            &task.start_time,
            &task.end_time,
            priority_key(task.priority),
            &task.category_id,
            status_key(task.status),
            task.estimated_duration,
            task.actual_duration,
            serde_json::to_string(&task.attachments).unwrap(),
            serde_json::to_string(&task.linked_note_ids).unwrap(),
            &task.created_at,
            &task.updated_at,
        ),
    )?;
    Ok(task.clone())
}

/// Load a single task by id, including its subtasks and tags.
pub fn get_task(conn: &Connection, id: &str) -> rusqlite::Result<Option<Task>> {
    let mut row = conn.query_row(
        "SELECT id, title, description, start_date, due_date, start_time, end_time,
                priority, category_id, status, estimated_duration, actual_duration,
                attachments, linked_note_ids, created_at, updated_at
         FROM tasks WHERE id = ?1",
        [id],
        |row| {
            Ok(Task {
                id: row.get(0)?,
                title: row.get(1)?,
                description: row.get(2)?,
                start_date: row.get(3)?,
                due_date: row.get(4)?,
                start_time: row.get(5)?,
                end_time: row.get(6)?,
                priority: priority_from_key(&row.get::<_, String>(7)?),
                category_id: row.get(8)?,
                status: status_from_key(&row.get::<_, String>(9)?),
                estimated_duration: row.get(10)?,
                actual_duration: row.get(11)?,
                attachments: serde_json::from_str(&row.get::<_, String>(12)?).unwrap_or_default(),
                linked_note_ids: serde_json::from_str(&row.get::<_, String>(13)?)
                    .unwrap_or_default(),
                created_at: row.get(14)?,
                updated_at: row.get(15)?,
            })
        },
    )
    .optional()?;

    if let Some(ref mut task) = row {
        task.attachments = task.attachments.clone();
        task.linked_note_ids = task.linked_note_ids.clone();
    }

    Ok(row)
}

/// List all tasks (not archived by default).
pub fn list_tasks(conn: &Connection, include_archived: bool) -> rusqlite::Result<Vec<Task>> {
    let mut stmt = if include_archived {
        conn.prepare(
            "SELECT id, title, description, start_date, due_date, start_time, end_time,
                    priority, category_id, status, estimated_duration, actual_duration,
                    attachments, linked_note_ids, created_at, updated_at
             FROM tasks ORDER BY created_at DESC",
        )?
    } else {
        conn.prepare(
            "SELECT id, title, description, start_date, due_date, start_time, end_time,
                    priority, category_id, status, estimated_duration, actual_duration,
                    attachments, linked_note_ids, created_at, updated_at
             FROM tasks WHERE status != 'archived' ORDER BY created_at DESC",
        )?
    };

    let tasks = stmt.query_map([], |row| {
        Ok(Task {
            id: row.get(0)?,
            title: row.get(1)?,
            description: row.get(2)?,
            start_date: row.get(3)?,
            due_date: row.get(4)?,
            start_time: row.get(5)?,
            end_time: row.get(6)?,
            priority: priority_from_key(&row.get::<_, String>(7)?),
            category_id: row.get(8)?,
            status: status_from_key(&row.get::<_, String>(9)?),
            estimated_duration: row.get(10)?,
            actual_duration: row.get(11)?,
            attachments: serde_json::from_str(&row.get::<_, String>(12)?).unwrap_or_default(),
            linked_note_ids: serde_json::from_str(&row.get::<_, String>(13)?)
                .unwrap_or_default(),
            created_at: row.get(14)?,
            updated_at: row.get(15)?,
        })
    })?;

    let mut out = Vec::new();
    for t in tasks {
        out.push(t?);
    }
    Ok(out)
}

/// Update an existing task in place.
pub fn update_task(conn: &Connection, task: &Task) -> rusqlite::Result<Task> {
    conn.execute(
        "UPDATE tasks SET title = ?2, description = ?3, start_date = ?4, due_date = ?5,
             start_time = ?6, end_time = ?7, priority = ?8, category_id = ?9,
             status = ?10, estimated_duration = ?11, actual_duration = ?12,
             attachments = ?13, linked_note_ids = ?14, updated_at = ?15
         WHERE id = ?1",
        (
            &task.id,
            &task.title,
            &task.description,
            &task.start_date,
            &task.due_date,
            &task.start_time,
            &task.end_time,
            priority_key(task.priority),
            &task.category_id,
            status_key(task.status),
            task.estimated_duration,
            task.actual_duration,
            serde_json::to_string(&task.attachments).unwrap(),
            serde_json::to_string(&task.linked_note_ids).unwrap(),
            &task.updated_at,
        ),
    )?;
    Ok(task.clone())
}

/// Delete a task and its subtasks, reminders, recurrence rules and tag links.
pub fn delete_task(conn: &Connection, id: &str) -> rusqlite::Result<usize> {
    Ok(conn.execute("DELETE FROM tasks WHERE id = ?1", [id])?)
}

/// Insert a subtask.
pub fn insert_subtask(conn: &Connection, subtask: &Subtask) -> rusqlite::Result<Subtask> {
    conn.execute(
        "INSERT INTO subtasks (id, task_id, title, completed, order_index, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
        (
            &subtask.id,
            &subtask.task_id,
            &subtask.title,
            subtask.completed as i32,
            subtask.order_index,
            &subtask.created_at,
        ),
    )?;
    Ok(subtask.clone())
}

/// List subtasks for a task, ordered by order_index.
pub fn list_subtasks(conn: &Connection, task_id: &str) -> rusqlite::Result<Vec<Subtask>> {
    let mut stmt = conn.prepare(
        "SELECT id, task_id, title, completed, order_index, created_at
         FROM subtasks WHERE task_id = ?1 ORDER BY order_index ASC",
    )?;
    let rows = stmt.query_map([task_id], |row| {
        Ok(Subtask {
            id: row.get(0)?,
            task_id: row.get(1)?,
            title: row.get(2)?,
            completed: row.get::<_, i32>(3)? != 0,
            order_index: row.get(4)?,
            created_at: row.get(5)?,
        })
    })?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}

/// Mark a subtask completed/incomplete.
pub fn toggle_subtask(conn: &Connection, id: &str, completed: bool) -> rusqlite::Result<()> {
    conn.execute(
        "UPDATE subtasks SET completed = ?2 WHERE id = ?1",
        (id, completed as i32),
    )?;
    Ok(())
}

/// Update a subtask's title or order_index.
pub fn update_subtask(
    conn: &Connection,
    id: &str,
    title: &str,
    completed: bool,
    order_index: i32,
) -> rusqlite::Result<usize> {
    conn.execute(
        "UPDATE subtasks SET title = ?2, completed = ?3, order_index = ?4 WHERE id = ?1",
        (id, title, completed as i32, order_index),
    )
}

/// Delete a subtask.
pub fn delete_subtask(conn: &Connection, id: &str) -> rusqlite::Result<usize> {
    conn.execute("DELETE FROM subtasks WHERE id = ?1", [id])
}

/// Insert a category.
pub fn insert_category(conn: &Connection, category: &Category) -> rusqlite::Result<Category> {
    conn.execute(
        "INSERT INTO categories (id, name, color, created_at) VALUES (?1, ?2, ?3, ?4)",
        (&category.id, &category.name, &category.color, &category.created_at),
    )?;
    Ok(category.clone())
}

/// List all categories.
pub fn list_categories(conn: &Connection) -> rusqlite::Result<Vec<Category>> {
    let mut stmt =
        conn.prepare("SELECT id, name, color, created_at FROM categories ORDER BY name ASC")?;
    let rows = stmt.query_map([], |row| {
        Ok(Category {
            id: row.get(0)?,
            name: row.get(1)?,
            color: row.get(2)?,
            created_at: row.get(3)?,
        })
    })?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}

/// Update a category.
pub fn update_category(conn: &Connection, id: &str, name: &str, color: &str) -> rusqlite::Result<usize> {
    conn.execute(
        "UPDATE categories SET name = ?2, color = ?3 WHERE id = ?1",
        [id, name, color],
    )
}

/// Delete a category (tasks referencing it will have category_id set to NULL).
pub fn delete_category(conn: &Connection, id: &str) -> rusqlite::Result<usize> {
    conn.execute("DELETE FROM categories WHERE id = ?1", [id])
}

/// Insert a tag.
pub fn insert_tag(conn: &Connection, tag: &Tag) -> rusqlite::Result<Tag> {
    conn.execute(
        "INSERT INTO tags (id, name, color, created_at) VALUES (?1, ?2, ?3, ?4)",
        (&tag.id, &tag.name, &tag.color, &tag.created_at),
    )?;
    Ok(tag.clone())
}

/// List all tags.
pub fn list_tags(conn: &Connection) -> rusqlite::Result<Vec<Tag>> {
    let mut stmt = conn.prepare("SELECT id, name, color, created_at FROM tags ORDER BY name ASC")?;
    let rows = stmt.query_map([], |row| {
        Ok(Tag {
            id: row.get(0)?,
            name: row.get(1)?,
            color: row.get(2)?,
            created_at: row.get(3)?,
        })
    })?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}

/// Link a tag to a task.
pub fn tag_task(conn: &Connection, task_id: &str, tag_id: &str) -> rusqlite::Result<()> {
    conn.execute(
        "INSERT OR IGNORE INTO task_tags (task_id, tag_id) VALUES (?1, ?2)",
        [task_id, tag_id],
    )?;
    Ok(())
}

/// Unlink a tag from a task.
pub fn untag_task(conn: &Connection, task_id: &str, tag_id: &str) -> rusqlite::Result<usize> {
    Ok(conn.execute(
        "DELETE FROM task_tags WHERE task_id = ?1 AND tag_id = ?2",
        [task_id, tag_id],
    )?)
}

/// List tag ids linked to a task.
pub fn list_task_tag_ids(conn: &Connection, task_id: &str) -> rusqlite::Result<Vec<String>> {
    let mut stmt =
        conn.prepare("SELECT tag_id FROM task_tags WHERE task_id = ?1 ORDER BY tag_id")?;
    let rows = stmt.query_map([task_id], |row| row.get(0))?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}

/// Update a tag.
pub fn update_tag(conn: &Connection, id: &str, name: &str, color: &str) -> rusqlite::Result<usize> {
    conn.execute(
        "UPDATE tags SET name = ?2, color = ?3 WHERE id = ?1",
        [id, name, color],
    )
}

/// Delete a tag.
pub fn delete_tag(conn: &Connection, id: &str) -> rusqlite::Result<usize> {
    conn.execute("DELETE FROM tags WHERE id = ?1", [id])
}

/// List all `(task_id, tag_id)` pairs in one query.
pub fn list_all_task_tag_links(conn: &Connection) -> rusqlite::Result<Vec<(String, String)>> {
    let mut stmt = conn.prepare("SELECT task_id, tag_id FROM task_tags ORDER BY task_id, tag_id")?;
    let rows = stmt.query_map([], |row| Ok((row.get(0)?, row.get(1)?)))?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}

/// Insert a reminder.
pub fn insert_reminder(conn: &Connection, reminder: &Reminder) -> rusqlite::Result<Reminder> {
    conn.execute(
        "INSERT INTO reminders (id, task_id, trigger_type, trigger_time, snooze_until, status,
             channel, repeat_interval_minutes, last_fired_at, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
        (
            &reminder.id,
            &reminder.task_id,
            trigger_type_key(reminder.trigger_type),
            &reminder.trigger_time,
            &reminder.snooze_until,
            reminder_status_key(reminder.status),
            reminder_channel_key(reminder.channel),
            reminder.repeat_interval_minutes,
            &reminder.last_fired_at,
            &reminder.created_at,
        ),
    )?;
    Ok(reminder.clone())
}

fn map_reminder_row(row: &rusqlite::Row<'_>) -> rusqlite::Result<Reminder> {
    Ok(Reminder {
        id: row.get(0)?,
        task_id: row.get(1)?,
        trigger_type: trigger_type_from_key(&row.get::<_, String>(2)?),
        trigger_time: row.get(3)?,
        snooze_until: row.get(4)?,
        status: reminder_status_from_key(&row.get::<_, String>(5)?),
        channel: reminder_channel_from_key(&row.get::<_, String>(6)?),
        repeat_interval_minutes: row.get(7)?,
        last_fired_at: row.get(8)?,
        created_at: row.get(9)?,
    })
}

/// List reminders for a task.
pub fn list_reminders(conn: &Connection, task_id: &str) -> rusqlite::Result<Vec<Reminder>> {
    let mut stmt = conn.prepare(
        "SELECT id, task_id, trigger_type, trigger_time, snooze_until, status,
                channel, repeat_interval_minutes, last_fired_at, created_at
         FROM reminders WHERE task_id = ?1 ORDER BY trigger_time ASC",
    )?;
    let rows = stmt.query_map([task_id], map_reminder_row)?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}

/// List all reminders across tasks.
pub fn list_all_reminders(conn: &Connection) -> rusqlite::Result<Vec<Reminder>> {
    let mut stmt = conn.prepare(
        "SELECT id, task_id, trigger_type, trigger_time, snooze_until, status,
                channel, repeat_interval_minutes, last_fired_at, created_at
         FROM reminders ORDER BY trigger_time ASC",
    )?;
    let rows = stmt.query_map([], map_reminder_row)?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}

/// List pending/snoozed reminders whose effective trigger time is `<= now_iso`.
pub fn list_due_reminders(conn: &Connection, now_iso: &str) -> rusqlite::Result<Vec<Reminder>> {
    let mut stmt = conn.prepare(
        "SELECT r.id, r.task_id, r.trigger_type, r.trigger_time, r.snooze_until, r.status,
                r.channel, r.repeat_interval_minutes, r.last_fired_at, r.created_at
         FROM reminders r
         INNER JOIN tasks t ON t.id = r.task_id
         WHERE t.status NOT IN ('completed', 'archived')
           AND (
             (r.status = 'pending' AND r.trigger_type IN ('datetime', 'interval') AND r.trigger_time <= ?1)
             OR (r.status = 'snoozed' AND r.snooze_until IS NOT NULL AND r.snooze_until <= ?1)
           )
         ORDER BY r.trigger_time ASC",
    )?;
    let rows = stmt.query_map([now_iso], map_reminder_row)?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}

/// Snooze a reminder until `snooze_until_iso`.
pub fn snooze_reminder(
    conn: &Connection,
    id: &str,
    snooze_until_iso: &str,
) -> rusqlite::Result<usize> {
    conn.execute(
        "UPDATE reminders SET status = 'snoozed', snooze_until = ?2 WHERE id = ?1",
        [id, snooze_until_iso],
    )
}

/// Dismiss a reminder so it will not fire again.
pub fn dismiss_reminder(conn: &Connection, id: &str) -> rusqlite::Result<usize> {
    conn.execute(
        "UPDATE reminders SET status = 'dismissed', snooze_until = NULL WHERE id = ?1",
        [id],
    )
}

/// Mark a reminder as fired (or reschedule if `next_trigger_time` is provided for interval reminders).
pub fn mark_reminder_fired(
    conn: &Connection,
    id: &str,
    fired_at_iso: &str,
    next_trigger_time: Option<&str>,
) -> rusqlite::Result<usize> {
    if let Some(next_time) = next_trigger_time {
        conn.execute(
            "UPDATE reminders SET status = 'pending', trigger_time = ?2, snooze_until = NULL, last_fired_at = ?3 WHERE id = ?1",
            (id, next_time, fired_at_iso),
        )
    } else {
        conn.execute(
            "UPDATE reminders SET status = 'fired', snooze_until = NULL, last_fired_at = ?2 WHERE id = ?1",
            (id, fired_at_iso),
        )
    }
}

/// Delete a reminder.
pub fn delete_reminder(conn: &Connection, id: &str) -> rusqlite::Result<usize> {
    conn.execute("DELETE FROM reminders WHERE id = ?1", [id])
}

/// Insert a notification history entry.
pub fn insert_notification_log(
    conn: &Connection,
    entry: &NotificationLogEntry,
) -> rusqlite::Result<()> {
    conn.execute(
        "INSERT INTO notification_log (id, reminder_id, task_id, title, body, fired_at, action)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
        (
            &entry.id,
            &entry.reminder_id,
            &entry.task_id,
            &entry.title,
            &entry.body,
            &entry.fired_at,
            &entry.action,
        ),
    )?;
    Ok(())
}

/// List recent notification history entries.
pub fn list_notification_log(
    conn: &Connection,
    limit: i64,
) -> rusqlite::Result<Vec<NotificationLogEntry>> {
    let mut stmt = conn.prepare(
        "SELECT id, reminder_id, task_id, title, body, fired_at, action
         FROM notification_log ORDER BY fired_at DESC LIMIT ?1",
    )?;
    let rows = stmt.query_map([limit], |row| {
        Ok(NotificationLogEntry {
            id: row.get(0)?,
            reminder_id: row.get(1)?,
            task_id: row.get(2)?,
            title: row.get(3)?,
            body: row.get(4)?,
            fired_at: row.get(5)?,
            action: row.get(6)?,
        })
    })?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}

/// Clear notification history.
pub fn clear_notification_log(conn: &Connection) -> rusqlite::Result<usize> {
    conn.execute("DELETE FROM notification_log", [])
}

/// Insert a recurrence rule.
pub fn insert_recurrence_rule(
    conn: &Connection,
    rule: &RecurrenceRule,
) -> rusqlite::Result<RecurrenceRule> {
    conn.execute(
        "INSERT INTO recurrence_rules (id, task_id, frequency, interval, days_of_week, end_date,
             repeat_until_done, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
        (
            &rule.id,
            &rule.task_id,
            frequency_key(rule.frequency),
            rule.interval,
            serde_json::to_string(&rule.days_of_week).unwrap(),
            &rule.end_date,
            rule.repeat_until_done as i32,
            &rule.created_at,
        ),
    )?;
    Ok(rule.clone())
}

/// List recurrence rules for a task.
pub fn list_recurrence_rules(conn: &Connection, task_id: &str) -> rusqlite::Result<Vec<RecurrenceRule>> {
    let mut stmt = conn.prepare(
        "SELECT id, task_id, frequency, interval, days_of_week, end_date, repeat_until_done, created_at
         FROM recurrence_rules WHERE task_id = ?1",
    )?;
    let rows = stmt.query_map([task_id], |row| {
        Ok(RecurrenceRule {
            id: row.get(0)?,
            task_id: row.get(1)?,
            frequency: frequency_from_key(&row.get::<_, String>(2)?),
            interval: row.get(3)?,
            days_of_week: serde_json::from_str(&row.get::<_, String>(4)?).unwrap_or_default(),
            end_date: row.get(5)?,
            repeat_until_done: row.get::<_, i32>(6)? != 0,
            created_at: row.get(7)?,
        })
    })?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}

/// Delete a recurrence rule.
pub fn delete_recurrence_rule(conn: &Connection, id: &str) -> rusqlite::Result<usize> {
    conn.execute("DELETE FROM recurrence_rules WHERE id = ?1", [id])
}

/// Update a recurrence rule.
pub fn update_recurrence_rule(
    conn: &Connection,
    rule: &RecurrenceRule,
) -> rusqlite::Result<usize> {
    conn.execute(
        "UPDATE recurrence_rules
         SET frequency = ?2, interval = ?3, days_of_week = ?4, end_date = ?5, repeat_until_done = ?6
         WHERE id = ?1",
        (
            &rule.id,
            frequency_key(rule.frequency),
            rule.interval,
            serde_json::to_string(&rule.days_of_week).unwrap(),
            &rule.end_date,
            rule.repeat_until_done as i32,
        ),
    )
}

/// When a task transitions to `Completed`, spawns the next occurrence if it has
/// a recurrence rule whose `end_date` has not been exceeded.
pub fn spawn_next_recurrence_if_needed(
    conn: &Connection,
    completed_task: &Task,
) -> rusqlite::Result<Option<Task>> {
    let rules = list_recurrence_rules(conn, &completed_task.id)?;
    let Some(rule) = rules.into_iter().next() else {
        return Ok(None);
    };

    let base_date = completed_task
        .due_date
        .as_deref()
        .and_then(crate::recurrence::parse_date)
        .unwrap_or_else(|| chrono::Local::now().date_naive());

    let Some(next_due) = crate::recurrence::next_due_date(&rule, base_date) else {
        return Ok(None);
    };

    let now = chrono::Utc::now().to_rfc3339();
    let next_id = uuid::Uuid::new_v4().to_string();
    let next_task = Task {
        id: next_id.clone(),
        title: completed_task.title.clone(),
        description: completed_task.description.clone(),
        start_date: completed_task.start_date.as_ref().map(|_| next_due.clone()),
        due_date: Some(next_due),
        start_time: completed_task.start_time.clone(),
        end_time: completed_task.end_time.clone(),
        priority: completed_task.priority,
        category_id: completed_task.category_id.clone(),
        status: TaskStatus::Todo,
        estimated_duration: completed_task.estimated_duration,
        actual_duration: 0,
        attachments: completed_task.attachments.clone(),
        linked_note_ids: completed_task.linked_note_ids.clone(),
        created_at: now.clone(),
        updated_at: now.clone(),
    };

    insert_task(conn, &next_task)?;

    for sub in list_subtasks(conn, &completed_task.id)? {
        let new_sub = Subtask {
            id: uuid::Uuid::new_v4().to_string(),
            task_id: next_id.clone(),
            title: sub.title,
            completed: false,
            order_index: sub.order_index,
            created_at: now.clone(),
        };
        insert_subtask(conn, &new_sub)?;
    }

    for tag_id in list_task_tag_ids(conn, &completed_task.id)? {
        tag_task(conn, &next_id, &tag_id)?;
    }

    let next_rule = RecurrenceRule {
        id: uuid::Uuid::new_v4().to_string(),
        task_id: next_id,
        frequency: rule.frequency,
        interval: rule.interval,
        days_of_week: rule.days_of_week,
        end_date: rule.end_date,
        repeat_until_done: rule.repeat_until_done,
        created_at: now,
    };
    insert_recurrence_rule(conn, &next_rule)?;

    Ok(Some(next_task))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::open_in_memory;

    fn test_task() -> Task {
        Task {
            id: "task-1".to_string(),
            title: "Test task".to_string(),
            description: "A test".to_string(),
            priority: Priority::High,
            status: TaskStatus::Todo,
            estimated_duration: 60,
            ..Default::default()
        }
    }

    #[test]
    fn insert_and_get_task_roundtrips() {
        let conn = open_in_memory();
        let task = test_task();
        insert_task(&conn, &task).unwrap();
        let loaded = get_task(&conn, "task-1").unwrap().unwrap();
        assert_eq!(loaded.title, "Test task");
        assert_eq!(loaded.priority, Priority::High);
        assert_eq!(loaded.status, TaskStatus::Todo);
    }

    #[test]
    fn update_task_changes_fields() {
        let conn = open_in_memory();
        let mut task = test_task();
        insert_task(&conn, &task).unwrap();
        task.title = "Updated".to_string();
        task.status = TaskStatus::InProgress;
        update_task(&conn, &task).unwrap();
        let loaded = get_task(&conn, "task-1").unwrap().unwrap();
        assert_eq!(loaded.title, "Updated");
        assert_eq!(loaded.status, TaskStatus::InProgress);
    }

    #[test]
    fn list_tasks_excludes_archived_by_default() {
        let conn = open_in_memory();
        let mut done = test_task();
        done.id = "done-1".to_string();
        done.status = TaskStatus::Completed;
        let mut archived = test_task();
        archived.id = "arch-1".to_string();
        archived.status = TaskStatus::Archived;
        insert_task(&conn, &done).unwrap();
        insert_task(&conn, &archived).unwrap();

        let visible = list_tasks(&conn, false).unwrap();
        let all = list_tasks(&conn, true).unwrap();
        assert_eq!(visible.len(), 1);
        assert_eq!(all.len(), 2);
    }

    #[test]
    fn subtask_crud() {
        let conn = open_in_memory();
        let task = test_task();
        insert_task(&conn, &task).unwrap();

        let sub = Subtask {
            id: "sub-1".to_string(),
            task_id: "task-1".to_string(),
            title: "Sub one".to_string(),
            completed: false,
            order_index: 0,
            ..Default::default()
        };
        insert_subtask(&conn, &sub).unwrap();
        let subs = list_subtasks(&conn, "task-1").unwrap();
        assert_eq!(subs.len(), 1);
        assert!(!subs[0].completed);

        toggle_subtask(&conn, "sub-1", true).unwrap();
        let subs = list_subtasks(&conn, "task-1").unwrap();
        assert!(subs[0].completed);
    }

    #[test]
    fn category_and_tag_flow() {
        let conn = open_in_memory();
        let cat = Category {
            id: "cat-1".to_string(),
            name: "Work".to_string(),
            color: "#ff0000".to_string(),
            ..Default::default()
        };
        let tag = Tag {
            id: "tag-1".to_string(),
            name: "Urgent".to_string(),
            color: "#00ff00".to_string(),
            ..Default::default()
        };
        insert_category(&conn, &cat).unwrap();
        insert_tag(&conn, &tag).unwrap();
        let task = test_task();
        insert_task(&conn, &task).unwrap();
        tag_task(&conn, "task-1", "tag-1").unwrap();

        let cats = list_categories(&conn).unwrap();
        let tags = list_tags(&conn).unwrap();
        let tag_ids = list_task_tag_ids(&conn, "task-1").unwrap();
        assert_eq!(cats.len(), 1);
        assert_eq!(tags.len(), 1);
        assert_eq!(tag_ids, vec!["tag-1".to_string()]);

        untag_task(&conn, "task-1", "tag-1").unwrap();
        let tag_ids = list_task_tag_ids(&conn, "task-1").unwrap();
        assert!(tag_ids.is_empty());
    }

    #[test]
    fn reminder_and_recurrence() {
        let conn = open_in_memory();
        let task = test_task();
        insert_task(&conn, &task).unwrap();

        let reminder = Reminder {
            id: "rem-1".to_string(),
            task_id: "task-1".to_string(),
            trigger_type: ReminderTriggerType::DateTime,
            trigger_time: "2026-12-20T09:00:00".to_string(),
            status: ReminderStatus::Pending,
            ..Default::default()
        };
        insert_reminder(&conn, &reminder).unwrap();
        let rems = list_reminders(&conn, "task-1").unwrap();
        assert_eq!(rems.len(), 1);
        assert_eq!(rems[0].trigger_type, ReminderTriggerType::DateTime);

        let rule = RecurrenceRule {
            id: "rec-1".to_string(),
            task_id: "task-1".to_string(),
            frequency: RecurrenceFrequency::Daily,
            interval: 2,
            days_of_week: vec![1, 3, 5],
            repeat_until_done: true,
            ..Default::default()
        };
        insert_recurrence_rule(&conn, &rule).unwrap();
        let rules = list_recurrence_rules(&conn, "task-1").unwrap();
        assert_eq!(rules.len(), 1);
        assert_eq!(rules[0].frequency, RecurrenceFrequency::Daily);
        assert_eq!(rules[0].days_of_week, vec![1, 3, 5]);
        assert!(rules[0].repeat_until_done);
    }

    #[test]
    fn delete_task_cascades() {
        let conn = open_in_memory();
        let task = test_task();
        insert_task(&conn, &task).unwrap();
        let sub = Subtask {
            id: "sub-1".to_string(),
            task_id: "task-1".to_string(),
            title: "Sub".to_string(),
            completed: false,
            order_index: 0,
            ..Default::default()
        };
        insert_subtask(&conn, &sub).unwrap();
        let reminder = Reminder {
            id: "rem-1".to_string(),
            task_id: "task-1".to_string(),
            trigger_type: ReminderTriggerType::DateTime,
            trigger_time: "2026-12-20T09:00:00".to_string(),
            ..Default::default()
        };
        insert_reminder(&conn, &reminder).unwrap();

        delete_task(&conn, "task-1").unwrap();
        assert!(get_task(&conn, "task-1").unwrap().is_none());
        assert!(list_subtasks(&conn, "task-1").unwrap().is_empty());
        assert!(list_reminders(&conn, "task-1").unwrap().is_empty());
    }

    #[test]
    fn due_reminders_snooze_and_notification_log() {
        let conn = open_in_memory();
        let task = test_task();
        insert_task(&conn, &task).unwrap();

        let rem = Reminder {
            id: "rem-due".to_string(),
            task_id: "task-1".to_string(),
            trigger_type: ReminderTriggerType::DateTime,
            trigger_time: "2026-12-20T09:00:00Z".to_string(),
            channel: ReminderChannel::Modal,
            ..Default::default()
        };
        insert_reminder(&conn, &rem).unwrap();

        let due = list_due_reminders(&conn, "2026-12-20T09:05:00Z").unwrap();
        assert_eq!(due.len(), 1);
        assert_eq!(due[0].channel, ReminderChannel::Modal);

        snooze_reminder(&conn, "rem-due", "2026-12-20T09:20:00Z").unwrap();
        assert!(list_due_reminders(&conn, "2026-12-20T09:10:00Z")
            .unwrap()
            .is_empty());
        assert_eq!(
            list_due_reminders(&conn, "2026-12-20T09:25:00Z")
                .unwrap()
                .len(),
            1
        );

        mark_reminder_fired(&conn, "rem-due", "2026-12-20T09:25:00Z", None).unwrap();
        assert!(list_due_reminders(&conn, "2026-12-20T09:30:00Z")
            .unwrap()
            .is_empty());

        let log = NotificationLogEntry {
            id: "log-1".to_string(),
            reminder_id: Some("rem-due".to_string()),
            task_id: Some("task-1".to_string()),
            title: "Test task".to_string(),
            body: "Due now".to_string(),
            fired_at: "2026-12-20T09:25:00Z".to_string(),
            action: "shown".to_string(),
        };
        insert_notification_log(&conn, &log).unwrap();
        assert_eq!(list_notification_log(&conn, 10).unwrap().len(), 1);
        clear_notification_log(&conn).unwrap();
        assert!(list_notification_log(&conn, 10).unwrap().is_empty());
    }

    #[test]
    fn spawn_next_recurrence_on_completion() {
        let conn = open_in_memory();
        let mut task = test_task();
        task.due_date = Some("2026-12-20".to_string());
        insert_task(&conn, &task).unwrap();

        let sub = Subtask {
            id: "sub-1".to_string(),
            task_id: "task-1".to_string(),
            title: "Step 1".to_string(),
            completed: true,
            order_index: 0,
            ..Default::default()
        };
        insert_subtask(&conn, &sub).unwrap();

        let rule = RecurrenceRule {
            id: "rec-1".to_string(),
            task_id: "task-1".to_string(),
            frequency: RecurrenceFrequency::Daily,
            interval: 2,
            ..Default::default()
        };
        insert_recurrence_rule(&conn, &rule).unwrap();

        let spawned = spawn_next_recurrence_if_needed(&conn, &task)
            .unwrap()
            .expect("should spawn next occurrence");
        assert_eq!(spawned.due_date.as_deref(), Some("2026-12-22"));
        assert_eq!(spawned.status, TaskStatus::Todo);
        let next_subs = list_subtasks(&conn, &spawned.id).unwrap();
        assert_eq!(next_subs.len(), 1);
        assert!(!next_subs[0].completed);
        assert_eq!(list_recurrence_rules(&conn, &spawned.id).unwrap().len(), 1);
    }
}
