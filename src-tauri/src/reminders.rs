//! Background reminder scheduler and notification dispatcher.
//!
//! Runs a lightweight loop that checks SQLite every 15 seconds for due
//! reminders, sends Windows Toast notifications, logs to `notification_log`,
//! and emits `reminder:fired` events to the React frontend.

use std::time::Duration;

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_notification::NotificationExt;
use uuid::Uuid;

use crate::state::AppState;
use crate::task::{
    get_task, insert_notification_log, list_due_reminders, mark_reminder_fired,
    reminder_channel_key, NotificationLogEntry, ReminderTriggerType,
};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ReminderFiredPayload {
    pub reminder_id: String,
    pub task_id: String,
    pub title: String,
    pub body: String,
    pub channel: String,
    pub fired_at: String,
}

/// Starts the background reminder polling thread.
pub fn start_scheduler(app: AppHandle) {
    std::thread::spawn(move || loop {
        std::thread::sleep(Duration::from_secs(15));
        process_due_reminders(&app);
    });
}

fn process_due_reminders(app: &AppHandle) {
    let state = app.state::<AppState>();
    let now_utc = chrono::Utc::now();
    let now_iso = now_utc.to_rfc3339();

    let fired_items: Vec<ReminderFiredPayload> = {
        let Ok(conn) = state.db.lock() else {
            return;
        };

        let Ok(due) = list_due_reminders(&conn, &now_iso) else {
            return;
        };

        let mut out = Vec::with_capacity(due.len());
        for rem in due {
            let Ok(Some(task)) = get_task(&conn, &rem.task_id) else {
                continue;
            };

            let next_trigger = if rem.trigger_type == ReminderTriggerType::Interval
                && rem.repeat_interval_minutes > 0
            {
                Some(
                    (now_utc + chrono::Duration::minutes(rem.repeat_interval_minutes as i64))
                        .to_rfc3339(),
                )
            } else {
                None
            };

            if mark_reminder_fired(&conn, &rem.id, &now_iso, next_trigger.as_deref()).is_err() {
                continue;
            }

            let body = if task.description.trim().is_empty() {
                task.due_date.clone().unwrap_or_default()
            } else {
                task.description.clone()
            };

            let _ = insert_notification_log(
                &conn,
                &NotificationLogEntry {
                    id: Uuid::new_v4().to_string(),
                    reminder_id: Some(rem.id.clone()),
                    task_id: Some(task.id.clone()),
                    title: task.title.clone(),
                    body: body.clone(),
                    fired_at: now_iso.clone(),
                    action: "shown".to_string(),
                },
            );

            out.push(ReminderFiredPayload {
                reminder_id: rem.id,
                task_id: task.id,
                title: task.title,
                body,
                channel: reminder_channel_key(rem.channel).to_string(),
                fired_at: now_iso.clone(),
            });
        }
        out
    };

    for payload in fired_items {
        let _ = app
            .notification()
            .builder()
            .title(&payload.title)
            .body(&payload.body)
            .show();

        let _ = app.emit("reminder:fired", &payload);
    }
}
