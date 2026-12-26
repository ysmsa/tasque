import { create } from "zustand";
import { api, isTauriRuntime } from "../lib/api";
import { errorMessage } from "../lib/errors";
import type { Note, NoteFolder, NoteSummary } from "../lib/types";

interface NoteState {
  folders: NoteFolder[];
  notes: Note[];
  backlinksByNote: Record<string, NoteSummary[]>;
  loading: boolean;
  error: string | null;
  runtimeAvailable: boolean;

  loadAll: () => Promise<void>;
  search: (query: string) => Promise<void>;
  createFolder: (name: string, parentId?: string | null) => Promise<NoteFolder>;
  deleteFolder: (id: string) => Promise<void>;
  createNote: (input: {
    folderId?: string | null;
    title: string;
    content?: string;
    tags?: string[];
    linkedTaskIds?: string[];
  }) => Promise<Note>;
  updateNote: (input: {
    id: string;
    folderId?: string | null;
    clearFolder?: boolean;
    title?: string;
    content?: string;
    tags?: string[];
    linkedTaskIds?: string[];
  }) => Promise<Note>;
  deleteNote: (id: string) => Promise<void>;
  openDailyNote: (dateIso: string) => Promise<Note>;
  loadBacklinks: (noteId: string) => Promise<void>;
}

export const useNoteStore = create<NoteState>((set) => ({
  folders: [],
  notes: [],
  backlinksByNote: {},
  loading: false,
  error: null,
  runtimeAvailable: isTauriRuntime(),

  loadAll: async () => {
    if (!isTauriRuntime()) {
      set({ runtimeAvailable: false, loading: false });
      return;
    }
    set({ loading: true, error: null, runtimeAvailable: true });
    try {
      const [folders, notes] = await Promise.all([api.listNoteFolders(), api.listNotes()]);
      set({ folders, notes, loading: false });
    } catch (err) {
      set({ error: errorMessage(err), loading: false });
    }
  },

  search: async (query) => {
    if (!isTauriRuntime()) return;
    try {
      const notes = await api.searchNotes(query);
      set({ notes });
    } catch (err) {
      set({ error: errorMessage(err) });
    }
  },

  createFolder: async (name, parentId = null) => {
    const folder = await api.createNoteFolder(name, parentId);
    set((s) => ({ folders: [...s.folders, folder] }));
    return folder;
  },

  deleteFolder: async (id) => {
    await api.deleteNoteFolder(id);
    set((s) => ({
      folders: s.folders.filter((f) => f.id !== id && f.parentId !== id),
      notes: s.notes.map((n) => (n.folderId === id ? { ...n, folderId: null } : n)),
    }));
  },

  createNote: async (input) => {
    const note = await api.createNote(input);
    set((s) => ({ notes: [note, ...s.notes] }));
    return note;
  },

  updateNote: async (input) => {
    const updated = await api.updateNote(input);
    set((s) => ({
      notes: s.notes.map((n) => (n.id === updated.id ? updated : n)),
    }));
    return updated;
  },

  deleteNote: async (id) => {
    await api.deleteNote(id);
    set((s) => ({
      notes: s.notes.filter((n) => n.id !== id),
    }));
  },

  openDailyNote: async (dateIso) => {
    const note = await api.getOrCreateDailyNote(dateIso);
    set((s) => {
      const exists = s.notes.some((n) => n.id === note.id);
      return { notes: exists ? s.notes : [note, ...s.notes] };
    });
    return note;
  },

  loadBacklinks: async (noteId) => {
    const links = await api.listNoteBacklinks(noteId);
    set((s) => ({
      backlinksByNote: { ...s.backlinksByNote, [noteId]: links },
    }));
  },
}));
