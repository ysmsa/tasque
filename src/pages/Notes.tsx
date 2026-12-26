import { useEffect, useMemo, useState, type FormEvent, type MouseEvent } from "react";
import { useTranslation } from "react-i18next";
import {
  CalendarPlus,
  Folder,
  FolderPlus,
  Link2,
  Plus,
  Search,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { Badge, PageHeader } from "../components/ui/primitives";
import { renderMarkdownHtml } from "../lib/markdown";
import { toIsoDate } from "../lib/taskViews";
import type { Note } from "../lib/types";
import { useNoteStore } from "../stores/noteStore";
import { useTaskStore } from "../stores/taskStore";

type EditorMode = "edit" | "preview" | "split";

export function Notes() {
  const { t } = useTranslation();
  const {
    folders,
    notes,
    backlinksByNote,
    runtimeAvailable,
    loadAll,
    search,
    createFolder,
    deleteFolder,
    createNote,
    updateNote,
    deleteNote,
    openDailyNote,
    loadBacklinks,
  } = useNoteStore();
  const { tasks, loadAll: loadTasks } = useTaskStore();

  const [selectedFolderId, setSelectedFolderId] = useState<string | "all">("all");
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [newFolderName, setNewFolderName] = useState("");
  const [mode, setMode] = useState<EditorMode>("split");

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [tagsRaw, setTagsRaw] = useState("");
  const [folderId, setFolderId] = useState<string>("");
  const [linkedTaskIds, setLinkedTaskIds] = useState<string[]>([]);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    void loadAll();
    void loadTasks();
  }, [loadAll, loadTasks]);

  const activeNote: Note | undefined = useMemo(
    () => notes.find((n) => n.id === activeNoteId),
    [notes, activeNoteId],
  );

  useEffect(() => {
    if (!activeNote) return;
    setTitle(activeNote.title);
    setContent(activeNote.content);
    setTagsRaw(activeNote.tags.join(", "));
    setFolderId(activeNote.folderId ?? "");
    setLinkedTaskIds(activeNote.linkedTaskIds);
    void loadBacklinks(activeNote.id);
  }, [activeNote, loadBacklinks]);

  const visibleNotes = useMemo(() => {
    if (selectedFolderId === "all") return notes;
    return notes.filter((n) => (n.folderId ?? "") === selectedFolderId);
  }, [notes, selectedFolderId]);

  const previewHtml = useMemo(() => renderMarkdownHtml(content), [content]);
  const backlinks = activeNote ? backlinksByNote[activeNote.id] ?? [] : [];

  const handleSearch = (q: string) => {
    setSearchQuery(q);
    void search(q);
  };

  const handleCreateFolder = async (e: FormEvent) => {
    e.preventDefault();
    const name = newFolderName.trim();
    if (!name || !runtimeAvailable) return;
    await createFolder(name);
    setNewFolderName("");
  };

  const handleCreateFromTemplate = async (kind: "blank" | "meeting" | "daily" | "project") => {
    if (!runtimeAvailable) return;
    const today = new Date();
    const iso = toIsoDate(today.getFullYear(), today.getMonth(), today.getDate());
    const templates: Record<typeof kind, { title: string; content: string; tags: string[] }> = {
      blank: { title: t("notes.templateBlank"), content: "", tags: [] },
      meeting: {
        title: `${t("notes.templateMeeting")} (${iso})`,
        content: `# ${t("notes.templateMeeting")}\n\n- **Date:** ${iso}\n- **Participants:** \n\n## Notes\n- \n\n## Action Items\n- [ ] \n`,
        tags: ["meeting"],
      },
      daily: {
        title: `${t("notes.templateDaily")} (${iso})`,
        content: `# ${iso}\n\n## Focus\n- \n\n## Wins\n- \n\n## Tomorrow\n- \n`,
        tags: ["reflection"],
      },
      project: {
        title: t("notes.templateProject"),
        content: `# ${t("notes.templateProject")}\n\n## Goal\n\n## Milestones\n- [ ] \n`,
        tags: ["project"],
      },
    };
    const tpl = templates[kind];
    const created = await createNote({
      folderId: selectedFolderId === "all" ? null : selectedFolderId,
      title: tpl.title,
      content: tpl.content,
      tags: tpl.tags,
    });
    setActiveNoteId(created.id);
  };

  const handleOpenDaily = async () => {
    if (!runtimeAvailable) return;
    const today = new Date();
    const iso = toIsoDate(today.getFullYear(), today.getMonth(), today.getDate());
    const note = await openDailyNote(iso);
    setActiveNoteId(note.id);
  };

  const handleSave = async () => {
    if (!activeNote) return;
    const tags = tagsRaw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    await updateNote({
      id: activeNote.id,
      title: title.trim() || activeNote.title,
      content,
      tags,
      folderId: folderId || undefined,
      clearFolder: !folderId,
      linkedTaskIds,
    });
    await loadBacklinks(activeNote.id);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1600);
  };

  const handleDelete = async () => {
    if (!activeNote || !window.confirm(t("notes.deleteConfirm"))) return;
    await deleteNote(activeNote.id);
    setActiveNoteId(null);
  };

  const handlePreviewClick = async (e: MouseEvent<HTMLDivElement>) => {
    const target = (e.target as HTMLElement).closest<HTMLElement>("[data-wikilink]");
    if (!target) return;
    const linkTitle = target.dataset.wikilink;
    if (!linkTitle) return;
    const existing = notes.find((n) => n.title.toLowerCase() === linkTitle.toLowerCase());
    if (existing) {
      setActiveNoteId(existing.id);
    } else if (runtimeAvailable) {
      const created = await createNote({ title: linkTitle, content: `# ${linkTitle}\n\n` });
      setActiveNoteId(created.id);
    }
  };

  return (
    <div className="page">
      <PageHeader
        title={t("notes.title")}
        description={t("notes.subtitle")}
        meta={
          <div className="calendar-nav">
            <button
              type="button"
              className="button"
              onClick={() => void handleOpenDaily()}
              disabled={!runtimeAvailable}
            >
              <CalendarPlus size={16} aria-hidden="true" />
              {t("notes.dailyNote")}
            </button>
            <button
              type="button"
              className="button button--primary"
              onClick={() => void handleCreateFromTemplate("blank")}
              disabled={!runtimeAvailable}
            >
              <Plus size={16} aria-hidden="true" />
              {t("notes.newNote")}
            </button>
          </div>
        }
      />

      {!runtimeAvailable ? (
        <div className="alert" role="status">
          <TriangleAlert size={18} aria-hidden="true" />
          <div className="alert__body">
            <p className="alert__title">{t("notes.runtimeRequired")}</p>
          </div>
        </div>
      ) : null}

      <div className="notes-workspace">
        <aside className="card notes-sidebar">
          <div className="notes-sidebar__section">
            <div className="tasks-search">
              <Search size={15} aria-hidden="true" />
              <input
                type="search"
                className="input"
                value={searchQuery}
                onChange={(e) => handleSearch(e.target.value)}
                placeholder={t("notes.searchPlaceholder")}
              />
            </div>
          </div>

          <div className="notes-sidebar__section">
            <div className="notes-folder-list">
              <button
                type="button"
                className={`notes-folder-item${selectedFolderId === "all" ? " notes-folder-item--active" : ""}`}
                onClick={() => setSelectedFolderId("all")}
              >
                <Folder size={14} />
                <span>{t("notes.allNotes")}</span>
              </button>
              {folders.map((folder) => (
                <div key={folder.id} className="notes-folder-row">
                  <button
                    type="button"
                    className={`notes-folder-item${selectedFolderId === folder.id ? " notes-folder-item--active" : ""}`}
                    onClick={() => setSelectedFolderId(folder.id)}
                  >
                    <Folder size={14} />
                    <span>{folder.name}</span>
                  </button>
                  <button
                    type="button"
                    className="chip-remove"
                    onClick={() => void deleteFolder(folder.id)}
                    aria-label={t("notes.deleteNote")}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>

            {runtimeAvailable ? (
              <form className="inline-form" onSubmit={(e) => void handleCreateFolder(e)}>
                <input
                  type="text"
                  className="input"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder={t("notes.newFolderPlaceholder")}
                />
                <button type="submit" className="icon-button" aria-label={t("notes.addFolder")}>
                  <FolderPlus size={15} />
                </button>
              </form>
            ) : null}
          </div>

          {runtimeAvailable ? (
            <div className="notes-sidebar__section">
              <span className="sidebar__section-label">{t("notes.templates")}</span>
              <div className="template-grid">
                {(["meeting", "daily", "project"] as const).map((tpl) => (
                  <button
                    key={tpl}
                    type="button"
                    className="tag-chip"
                    onClick={() => void handleCreateFromTemplate(tpl)}
                  >
                    {t(`notes.template${tpl.charAt(0).toUpperCase()}${tpl.slice(1)}`)}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <div className="notes-list">
            {visibleNotes.map((note) => (
              <button
                key={note.id}
                type="button"
                className={`notes-list__item${activeNoteId === note.id ? " notes-list__item--active" : ""}`}
                onClick={() => setActiveNoteId(note.id)}
              >
                <span className="notes-list__title">{note.title}</span>
                <span className="muted-text">{note.updatedAt.slice(0, 10)}</span>
              </button>
            ))}
          </div>
        </aside>

        <section className="card notes-editor">
          {!activeNote ? (
            <div className="empty-state">
              <h3>{t("notes.emptyTitle")}</h3>
              <p>{t("notes.emptyDescription")}</p>
            </div>
          ) : (
            <div className="notes-editor__inner">
              <div className="notes-editor__toolbar">
                <input
                  type="text"
                  className="input notes-title-input"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t("notes.titlePlaceholder")}
                />

                <div className="segmented" role="group">
                  {(["edit", "split", "preview"] as EditorMode[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      className={`segmented__item${mode === m ? " segmented__item--active" : ""}`}
                      onClick={() => setMode(m)}
                    >
                      {t(`notes.${m}Mode`)}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  className="button button--primary"
                  onClick={() => void handleSave()}
                >
                  {savedNotice ? t("notes.saved") : t("notes.saveNote")}
                </button>
                <button
                  type="button"
                  className="button button--danger"
                  onClick={() => void handleDelete()}
                  aria-label={t("notes.deleteNote")}
                >
                  <Trash2 size={14} />
                </button>
              </div>

              <div className="form-grid" style={{ padding: "0 var(--space-4)" }}>
                <select
                  className="select"
                  value={folderId}
                  onChange={(e) => setFolderId(e.target.value)}
                  aria-label={t("notes.folderLabel")}
                >
                  <option value="">{t("notes.noFolder")}</option>
                  {folders.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>

                <input
                  type="text"
                  className="input"
                  value={tagsRaw}
                  onChange={(e) => setTagsRaw(e.target.value)}
                  placeholder={t("notes.tagsPlaceholder")}
                />
              </div>

              <div className={`notes-panes notes-panes--${mode}`}>
                {mode !== "preview" ? (
                  <textarea
                    className="textarea notes-textarea"
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder={t("notes.contentPlaceholder")}
                  />
                ) : null}

                {mode !== "edit" ? (
                  <div
                    className="notes-preview"
                    onClick={(e) => void handlePreviewClick(e)}
                    dangerouslySetInnerHTML={{ __html: previewHtml }}
                  />
                ) : null}
              </div>

              <div className="notes-footer">
                <div>
                  <h4 className="notes-footer__heading">
                    <Link2 size={14} /> {t("notes.backlinks")}
                  </h4>
                  {backlinks.length === 0 ? (
                    <p className="muted-text">{t("notes.noBacklinks")}</p>
                  ) : (
                    <div className="category-chips">
                      {backlinks.map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          className="tag-chip"
                          onClick={() => setActiveNoteId(b.id)}
                        >
                          {b.title}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {tasks.length > 0 ? (
                  <div>
                    <h4 className="notes-footer__heading">{t("notes.linkedTasks")}</h4>
                    <div className="category-chips">
                      {tasks.slice(0, 12).map((task) => {
                        const active = linkedTaskIds.includes(task.id);
                        return (
                          <button
                            key={task.id}
                            type="button"
                            className={`tag-chip${active ? " tag-chip--active" : ""}`}
                            onClick={() =>
                              setLinkedTaskIds((prev) =>
                                active ? prev.filter((id) => id !== task.id) : [...prev, task.id],
                              )
                            }
                          >
                            {task.title}
                            {active ? <Badge tone="success">✓</Badge> : null}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
