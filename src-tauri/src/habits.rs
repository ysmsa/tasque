//! Habits and streak tracking persistence layer.

use chrono::{Duration, NaiveDate};
use rusqlite::{Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "lowercase")]
pub enum HabitFrequency {
    #[default]
    Daily,
    Weekly,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct Habit {
    pub id: String,
    pub name: String,
    pub description: String,
    pub color: String,
    pub frequency: HabitFrequency,
    pub target_per_period: i32,
    pub unit: String,
    pub archived: bool,
    pub created_at: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct HabitLog {
    pub id: String,
    pub habit_id: String,
    pub log_date: String,
    pub count: i32,
    pub note: String,
    pub created_at: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct HabitWithStats {
    pub habit: Habit,
    pub today_count: i32,
    pub current_streak: i32,
    pub best_streak: i32,
    pub logs: Vec<HabitLog>,
}

fn freq_key(f: HabitFrequency) -> &'static str {
    match f {
        HabitFrequency::Daily => "daily",
        HabitFrequency::Weekly => "weekly",
    }
}

fn freq_from_key(raw: &str) -> HabitFrequency {
    match raw {
        "weekly" => HabitFrequency::Weekly,
        _ => HabitFrequency::Daily,
    }
}

pub fn insert_habit(conn: &Connection, habit: &Habit) -> rusqlite::Result<Habit> {
    conn.execute(
        "INSERT INTO habits (id, name, description, color, frequency, target_per_period, unit, archived, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
        (
            &habit.id,
            &habit.name,
            &habit.description,
            &habit.color,
            freq_key(habit.frequency),
            habit.target_per_period.max(1),
            &habit.unit,
            habit.archived as i32,
            &habit.created_at,
        ),
    )?;
    Ok(habit.clone())
}

pub fn update_habit(conn: &Connection, habit: &Habit) -> rusqlite::Result<Habit> {
    conn.execute(
        "UPDATE habits SET name = ?2, description = ?3, color = ?4, frequency = ?5,
             target_per_period = ?6, unit = ?7, archived = ?8
         WHERE id = ?1",
        (
            &habit.id,
            &habit.name,
            &habit.description,
            &habit.color,
            freq_key(habit.frequency),
            habit.target_per_period.max(1),
            &habit.unit,
            habit.archived as i32,
        ),
    )?;
    Ok(habit.clone())
}

pub fn delete_habit(conn: &Connection, id: &str) -> rusqlite::Result<usize> {
    conn.execute("DELETE FROM habits WHERE id = ?1", [id])
}

pub fn list_habits(conn: &Connection, include_archived: bool) -> rusqlite::Result<Vec<Habit>> {
    let sql = if include_archived {
        "SELECT id, name, description, color, frequency, target_per_period, unit, archived, created_at
         FROM habits ORDER BY created_at ASC"
    } else {
        "SELECT id, name, description, color, frequency, target_per_period, unit, archived, created_at
         FROM habits WHERE archived = 0 ORDER BY created_at ASC"
    };
    let mut stmt = conn.prepare(sql)?;
    let rows = stmt.query_map([], |row| {
        Ok(Habit {
            id: row.get(0)?,
            name: row.get(1)?,
            description: row.get(2)?,
            color: row.get(3)?,
            frequency: freq_from_key(&row.get::<_, String>(4)?),
            target_per_period: row.get(5)?,
            unit: row.get(6)?,
            archived: row.get::<_, i32>(7)? != 0,
            created_at: row.get(8)?,
        })
    })?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}

pub fn upsert_habit_log(
    conn: &Connection,
    habit_id: &str,
    log_date: &str,
    count: i32,
    note: &str,
) -> rusqlite::Result<HabitLog> {
    let existing_id: Option<String> = conn
        .query_row(
            "SELECT id FROM habit_logs WHERE habit_id = ?1 AND log_date = ?2",
            [habit_id, log_date],
            |row| row.get(0),
        )
        .optional()?;

    let id = existing_id.unwrap_or_else(|| Uuid::new_v4().to_string());
    let now = chrono::Utc::now().to_rfc3339();
    let clamped = count.max(0);

    conn.execute(
        "INSERT INTO habit_logs (id, habit_id, log_date, count, note, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)
         ON CONFLICT(habit_id, log_date) DO UPDATE SET count = excluded.count, note = excluded.note",
        (&id, habit_id, log_date, clamped, note, &now),
    )?;

    Ok(HabitLog {
        id,
        habit_id: habit_id.to_string(),
        log_date: log_date.to_string(),
        count: clamped,
        note: note.to_string(),
        created_at: now,
    })
}

pub fn list_habit_logs(conn: &Connection, habit_id: &str) -> rusqlite::Result<Vec<HabitLog>> {
    let mut stmt = conn.prepare(
        "SELECT id, habit_id, log_date, count, note, created_at
         FROM habit_logs WHERE habit_id = ?1 ORDER BY log_date ASC",
    )?;
    let rows = stmt.query_map([habit_id], |row| {
        Ok(HabitLog {
            id: row.get(0)?,
            habit_id: row.get(1)?,
            log_date: row.get(2)?,
            count: row.get(3)?,
            note: row.get(4)?,
            created_at: row.get(5)?,
        })
    })?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}

/// Computes `(current_streak, best_streak)` in days for completed logs (`count >= target`).
pub fn compute_streaks(logs: &[HabitLog], target: i32, today_iso: &str) -> (i32, i32) {
    let mut completed_dates: Vec<NaiveDate> = logs
        .iter()
        .filter(|l| l.count >= target.max(1))
        .filter_map(|l| NaiveDate::parse_from_str(&l.log_date, "%Y-%m-%d").ok())
        .collect();
    completed_dates.sort_unstable();
    completed_dates.dedup();

    if completed_dates.is_empty() {
        return (0, 0);
    }

    let mut best = 1;
    let mut run = 1;
    for pair in completed_dates.windows(2) {
        if pair[1] == pair[0] + Duration::days(1) {
            run += 1;
            best = best.max(run);
        } else {
            run = 1;
        }
    }

    let today = NaiveDate::parse_from_str(today_iso, "%Y-%m-%d")
        .unwrap_or_else(|_| chrono::Local::now().date_naive());
    let yesterday = today - Duration::days(1);

    let last = *completed_dates.last().unwrap();
    let current = if last == today || last == yesterday {
        let mut cur = 1;
        for pair in completed_dates.windows(2).rev() {
            if pair[1] == pair[0] + Duration::days(1) {
                cur += 1;
            } else {
                break;
            }
        }
        cur
    } else {
        0
    };

    (current, best)
}

pub fn list_habits_with_stats(
    conn: &Connection,
    include_archived: bool,
    today_iso: &str,
) -> rusqlite::Result<Vec<HabitWithStats>> {
    let habits = list_habits(conn, include_archived)?;
    let mut result = Vec::with_capacity(habits.len());
    for habit in habits {
        let logs = list_habit_logs(conn, &habit.id)?;
        let today_count = logs
            .iter()
            .find(|l| l.log_date == today_iso)
            .map(|l| l.count)
            .unwrap_or(0);
        let (current_streak, best_streak) =
            compute_streaks(&logs, habit.target_per_period, today_iso);
        result.push(HabitWithStats {
            habit,
            today_count,
            current_streak,
            best_streak,
            logs,
        });
    }
    Ok(result)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::open_in_memory;

    #[test]
    fn habit_logging_and_streaks() {
        let conn = open_in_memory();
        let habit = Habit {
            id: "h1".into(),
            name: "Drink Water".into(),
            target_per_period: 8,
            unit: "glasses".into(),
            color: "#0ea5e9".into(),
            created_at: "2026-12-20T00:00:00Z".into(),
            ..Default::default()
        };
        insert_habit(&conn, &habit).unwrap();

        upsert_habit_log(&conn, "h1", "2026-12-24", 8, "").unwrap();
        upsert_habit_log(&conn, "h1", "2026-12-25", 9, "").unwrap();
        upsert_habit_log(&conn, "h1", "2026-12-26", 4, "").unwrap();

        let stats = list_habits_with_stats(&conn, false, "2026-12-26").unwrap();
        assert_eq!(stats.len(), 1);
        assert_eq!(stats[0].today_count, 4);
        assert_eq!(stats[0].current_streak, 2);
        assert_eq!(stats[0].best_streak, 2);
    }
}
