//! Knowledge Base & Markdown Notes persistence layer (FTS5 + Backlinks).

use rusqlite::{Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct NoteFolder {
    pub id: String,
    pub name: String,
    pub parent_id: Option<String>,
    pub created_at: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct Note {
    pub id: String,
    pub folder_id: Option<String>,
    pub title: String,
    pub content: String,
    pub tags: Vec<String>,
    pub is_daily: bool,
    pub daily_date: Option<String>,
    pub attachments: Vec<String>,
    pub linked_task_ids: Vec<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct NoteSummary {
    pub id: String,
    pub title: String,
}

fn map_note_row(row: &rusqlite::Row<'_>) -> rusqlite::Result<Note> {
    Ok(Note {
        id: row.get(0)?,
        folder_id: row.get(1)?,
        title: row.get(2)?,
        content: row.get(3)?,
        tags: serde_json::from_str(&row.get::<_, String>(4)?).unwrap_or_default(),
        is_daily: row.get::<_, i32>(5)? != 0,
        daily_date: row.get(6)?,
        attachments: serde_json::from_str(&row.get::<_, String>(7)?).unwrap_or_default(),
        linked_task_ids: serde_json::from_str(&row.get::<_, String>(8)?).unwrap_or_default(),
        created_at: row.get(9)?,
        updated_at: row.get(10)?,
    })
}

/// Extracts `[[Target Title]]` wiki-links from Markdown content.
pub fn extract_wiki_links(content: &str) -> Vec<String> {
    let mut links = Vec::new();
    let mut rest = content;
    while let Some(start) = rest.find("[[") {
        let after = &rest[start + 2..];
        if let Some(end) = after.find("]]") {
            let inner = after[..end].trim();
            if !inner.is_empty() && !inner.contains('\n') {
                let target = inner.split('|').next().unwrap_or(inner).trim().to_string();
                if !target.is_empty() && !links.contains(&target) {
                    links.push(target);
                }
            }
            rest = &after[end + 2..];
        } else {
            break;
        }
    }
    links
}

/// Recomputes outgoing `note_links` for `source_note_id` from its `[[...]]` links.
pub fn sync_note_links(conn: &Connection, source_note_id: &str, content: &str) -> rusqlite::Result<()> {
    conn.execute("DELETE FROM note_links WHERE source_note_id = ?1", [source_note_id])?;
    for title in extract_wiki_links(content) {
        let target_id: Option<String> = conn
            .query_row(
                "SELECT id FROM notes WHERE lower(title) = lower(?1) AND id != ?2 LIMIT 1",
                (title, source_note_id),
                |row| row.get(0),
            )
            .optional()?;
        if let Some(tid) = target_id {
            conn.execute(
                "INSERT OR IGNORE INTO note_links (source_note_id, target_note_id) VALUES (?1, ?2)",
                [source_note_id, tid.as_str()],
            )?;
        }
    }
    Ok(())
}

pub fn insert_folder(conn: &Connection, folder: &NoteFolder) -> rusqlite::Result<NoteFolder> {
    conn.execute(
        "INSERT INTO note_folders (id, name, parent_id, created_at) VALUES (?1, ?2, ?3, ?4)",
        (&folder.id, &folder.name, &folder.parent_id, &folder.created_at),
    )?;
    Ok(folder.clone())
}

pub fn list_folders(conn: &Connection) -> rusqlite::Result<Vec<NoteFolder>> {
    let mut stmt =
        conn.prepare("SELECT id, name, parent_id, created_at FROM note_folders ORDER BY name ASC")?;
    let rows = stmt.query_map([], |row| {
        Ok(NoteFolder {
            id: row.get(0)?,
            name: row.get(1)?,
            parent_id: row.get(2)?,
            created_at: row.get(3)?,
        })
    })?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}

pub fn delete_folder(conn: &Connection, id: &str) -> rusqlite::Result<usize> {
    conn.execute("DELETE FROM note_folders WHERE id = ?1", [id])
}

pub fn insert_note(conn: &Connection, note: &Note) -> rusqlite::Result<Note> {
    conn.execute(
        "INSERT INTO notes (id, folder_id, title, content, tags, is_daily, daily_date,
             attachments, linked_task_ids, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)",
        (
            &note.id,
            &note.folder_id,
            &note.title,
            &note.content,
            serde_json::to_string(&note.tags).unwrap(),
            note.is_daily as i32,
            &note.daily_date,
            serde_json::to_string(&note.attachments).unwrap(),
            serde_json::to_string(&note.linked_task_ids).unwrap(),
            &note.created_at,
            &note.updated_at,
        ),
    )?;
    sync_note_links(conn, &note.id, &note.content)?;
    Ok(note.clone())
}

pub fn get_note(conn: &Connection, id: &str) -> rusqlite::Result<Option<Note>> {
    conn.query_row(
        "SELECT id, folder_id, title, content, tags, is_daily, daily_date,
                attachments, linked_task_ids, created_at, updated_at
         FROM notes WHERE id = ?1",
        [id],
        map_note_row,
    )
    .optional()
}

pub fn list_notes(conn: &Connection) -> rusqlite::Result<Vec<Note>> {
    let mut stmt = conn.prepare(
        "SELECT id, folder_id, title, content, tags, is_daily, daily_date,
                attachments, linked_task_ids, created_at, updated_at
         FROM notes ORDER BY updated_at DESC",
    )?;
    let rows = stmt.query_map([], map_note_row)?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}

pub fn update_note(conn: &Connection, note: &Note) -> rusqlite::Result<Note> {
    conn.execute(
        "UPDATE notes SET folder_id = ?2, title = ?3, content = ?4, tags = ?5,
             is_daily = ?6, daily_date = ?7, attachments = ?8, linked_task_ids = ?9,
             updated_at = ?10
         WHERE id = ?1",
        (
            &note.id,
            &note.folder_id,
            &note.title,
            &note.content,
            serde_json::to_string(&note.tags).unwrap(),
            note.is_daily as i32,
            &note.daily_date,
            serde_json::to_string(&note.attachments).unwrap(),
            serde_json::to_string(&note.linked_task_ids).unwrap(),
            &note.updated_at,
        ),
    )?;
    sync_note_links(conn, &note.id, &note.content)?;
    Ok(note.clone())
}

pub fn delete_note(conn: &Connection, id: &str) -> rusqlite::Result<usize> {
    conn.execute("DELETE FROM notes WHERE id = ?1", [id])
}

/// Gets or creates the daily note for `date_iso` (`YYYY-MM-DD`).
pub fn get_or_create_daily_note(conn: &Connection, date_iso: &str) -> rusqlite::Result<Note> {
    let existing: Option<Note> = conn
        .query_row(
            "SELECT id, folder_id, title, content, tags, is_daily, daily_date,
                    attachments, linked_task_ids, created_at, updated_at
             FROM notes WHERE is_daily = 1 AND daily_date = ?1 LIMIT 1",
            [date_iso],
            map_note_row,
        )
        .optional()?;

    if let Some(note) = existing {
        return Ok(note);
    }

    let now = chrono::Utc::now().to_rfc3339();
    let note = Note {
        id: Uuid::new_v4().to_string(),
        folder_id: None,
        title: date_iso.to_string(),
        content: format!("# {date_iso}\n\n- \n"),
        tags: vec!["daily".to_string()],
        is_daily: true,
        daily_date: Some(date_iso.to_string()),
        attachments: vec![],
        linked_task_ids: vec![],
        created_at: now.clone(),
        updated_at: now,
    };
    insert_note(conn, &note)
}

/// Full-text search over notes via SQLite FTS5.
pub fn search_notes(conn: &Connection, query: &str) -> rusqlite::Result<Vec<Note>> {
    let trimmed = query.trim();
    if trimmed.is_empty() {
        return list_notes(conn);
    }
    // Quote each token as an FTS5 prefix query to prevent syntax errors on punctuation.
    let fts_expr = trimmed
        .split_whitespace()
        .map(|tok| format!("\"{}\"*", tok.replace('"', "")))
        .collect::<Vec<_>>()
        .join(" AND ");

    let mut stmt = conn.prepare(
        "SELECT n.id, n.folder_id, n.title, n.content, n.tags, n.is_daily, n.daily_date,
                n.attachments, n.linked_task_ids, n.created_at, n.updated_at
         FROM notes_fts f
         INNER JOIN notes n ON n.rowid = f.rowid
         WHERE notes_fts MATCH ?1
         ORDER BY bm25(notes_fts), n.updated_at DESC",
    )?;
    let rows = stmt.query_map([fts_expr], map_note_row)?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r?);
    }
    Ok(out)
}

/// Returns notes that link to `note_id` via `[[...]]`.
pub fn list_backlinks(conn: &Connection, note_id: &str) -> rusqlite::Result<Vec<NoteSummary>> {
    let mut stmt = conn.prepare(
        "SELECT n.id, n.title
         FROM note_links l
         INNER JOIN notes n ON n.id = l.source_note_id
         WHERE l.target_note_id = ?1
         ORDER BY n.title ASC",
    )?;
    let rows = stmt.query_map([note_id], |row| {
        Ok(NoteSummary {
            id: row.get(0)?,
            title: row.get(1)?,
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
    fn wiki_links_and_backlinks_sync() {
        let conn = open_in_memory();
        let n1 = Note {
            id: "n1".into(),
            title: "Project Alpha".into(),
            content: "Overview".into(),
            created_at: "2026-12-26T00:00:00Z".into(),
            updated_at: "2026-12-26T00:00:00Z".into(),
            ..Default::default()
        };
        let n2 = Note {
            id: "n2".into(),
            title: "Meeting Notes".into(),
            content: "Discussed [[Project Alpha]] and [[Missing Note|alias]].".into(),
            created_at: "2026-12-26T00:00:00Z".into(),
            updated_at: "2026-12-26T00:00:00Z".into(),
            ..Default::default()
        };
        insert_note(&conn, &n1).unwrap();
        insert_note(&conn, &n2).unwrap();

        let backs = list_backlinks(&conn, "n1").unwrap();
        assert_eq!(backs.len(), 1);
        assert_eq!(backs[0].id, "n2");
    }

    #[test]
    fn fts5_search_matches_title_and_content() {
        let conn = open_in_memory();
        insert_note(
            &conn,
            &Note {
                id: "n1".into(),
                title: "Rust Architecture".into(),
                content: "SQLite FTS5 indexing".into(),
                tags: vec!["rust".into()],
                created_at: "2026-12-26T00:00:00Z".into(),
                updated_at: "2026-12-26T00:00:00Z".into(),
                ..Default::default()
            },
        )
        .unwrap();

        let hits = search_notes(&conn, "FTS5").unwrap();
        assert_eq!(hits.len(), 1);
        assert_eq!(hits[0].id, "n1");
    }

    #[test]
    fn daily_note_is_idempotent() {
        let conn = open_in_memory();
        let a = get_or_create_daily_note(&conn, "2026-12-26").unwrap();
        let b = get_or_create_daily_note(&conn, "2026-12-26").unwrap();
        assert_eq!(a.id, b.id);
    }
}
