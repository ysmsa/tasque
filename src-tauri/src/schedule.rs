//! Working / Study Schedule persistence layer.

use rusqlite::Connection;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "lowercase")]
pub enum ScheduleBlockType {
    #[default]
    Study,
    Work,
    Focus,
    Break,
    Other,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct ScheduleBlock {
    pub id: String,
    /// 1 = Monday .. 7 = Sunday
    pub day_of_week: i32,
    /// HH:MM (24-hour)
    pub start_time: String,
    /// HH:MM (24-hour)
    pub end_time: String,
    pub title: String,
    pub topic: String,
    pub block_type: ScheduleBlockType,
    pub color: String,
    pub location: String,
    pub created_at: String,
}

fn block_type_key(t: ScheduleBlockType) -> &'static str {
    match t {
        ScheduleBlockType::Study => "study",
        ScheduleBlockType::Work => "work",
        ScheduleBlockType::Focus => "focus",
        ScheduleBlockType::Break => "break",
        ScheduleBlockType::Other => "other",
    }
}

fn block_type_from_key(raw: &str) -> ScheduleBlockType {
    match raw {
        "work" => ScheduleBlockType::Work,
        "focus" => ScheduleBlockType::Focus,
        "break" => ScheduleBlockType::Break,
        "other" => ScheduleBlockType::Other,
        _ => ScheduleBlockType::Study,
    }
}

pub fn insert_schedule_block(
    conn: &Connection,
    block: &ScheduleBlock,
) -> rusqlite::Result<ScheduleBlock> {
    conn.execute(
        "INSERT INTO schedule_blocks (id, day_of_week, start_time, end_time, title, topic, block_type, color, location, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
        (
            &block.id,
            block.day_of_week.clamp(1, 7),
            &block.start_time,
            &block.end_time,
            &block.title,
            &block.topic,
            block_type_key(block.block_type),
            &block.color,
            &block.location,
            &block.created_at,
        ),
    )?;
    Ok(block.clone())
}

pub fn update_schedule_block(
    conn: &Connection,
    block: &ScheduleBlock,
) -> rusqlite::Result<ScheduleBlock> {
    conn.execute(
        "UPDATE schedule_blocks
         SET day_of_week = ?2, start_time = ?3, end_time = ?4, title = ?5,
             topic = ?6, block_type = ?7, color = ?8, location = ?9
         WHERE id = ?1",
        (
            &block.id,
            block.day_of_week.clamp(1, 7),
            &block.start_time,
            &block.end_time,
            &block.title,
            &block.topic,
            block_type_key(block.block_type),
            &block.color,
            &block.location,
        ),
    )?;
    Ok(block.clone())
}

pub fn delete_schedule_block(conn: &Connection, id: &str) -> rusqlite::Result<usize> {
    conn.execute("DELETE FROM schedule_blocks WHERE id = ?1", [id])
}

pub fn list_schedule_blocks(conn: &Connection) -> rusqlite::Result<Vec<ScheduleBlock>> {
    let mut stmt = conn.prepare(
        "SELECT id, day_of_week, start_time, end_time, title, topic, block_type, color, location, created_at
         FROM schedule_blocks
         ORDER BY day_of_week ASC, start_time ASC",
    )?;
    let rows = stmt.query_map([], |row| {
        Ok(ScheduleBlock {
            id: row.get(0)?,
            day_of_week: row.get(1)?,
            start_time: row.get(2)?,
            end_time: row.get(3)?,
            title: row.get(4)?,
            topic: row.get(5)?,
            block_type: block_type_from_key(&row.get::<_, String>(6)?),
            color: row.get(7)?,
            location: row.get(8)?,
            created_at: row.get(9)?,
        })
    })?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::open_in_memory;

    #[test]
    fn schedule_block_crud_roundtrip() {
        let conn = open_in_memory();
        let block = ScheduleBlock {
            id: "sb-1".into(),
            day_of_week: 1,
            start_time: "09:00".into(),
            end_time: "10:30".into(),
            title: "Matematik".into(),
            topic: "Türev & İntegral".into(),
            block_type: ScheduleBlockType::Study,
            color: "#4f46e5".into(),
            location: "Çalışma Odası".into(),
            created_at: "2026-12-26T00:00:00Z".into(),
        };
        insert_schedule_block(&conn, &block).unwrap();
        let list = list_schedule_blocks(&conn).unwrap();
        assert_eq!(list.len(), 1);
        assert_eq!(list[0].title, "Matematik");

        let mut updated = block.clone();
        updated.topic = "Limit".into();
        update_schedule_block(&conn, &updated).unwrap();
        assert_eq!(list_schedule_blocks(&conn).unwrap()[0].topic, "Limit");

        delete_schedule_block(&conn, "sb-1").unwrap();
        assert!(list_schedule_blocks(&conn).unwrap().is_empty());
    }
}
