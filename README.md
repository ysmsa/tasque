# Tasque

**Local-first, offline-first, open-source personal management and productivity center.**

Built with **Tauri 2 (Rust)**, **React 19**, **TypeScript**, **Vite 8**, and **SQLite** (`rusqlite`).
All data is stored exclusively in a local SQLite database on your device.

> **Status:** Phase 1 (Foundation), Phase 2 (Tasks, Calendar, Tray & Reminders), and Phase 3 (Markdown Notes with FTS5/Backlinks & Habits) are implemented.

---

<img width="1282" height="852" alt="image" src="https://github.com/user-attachments/assets/d9934446-3c44-4b51-8742-e437680e3d63" />

<img width="1282" height="852" alt="image" src="https://github.com/user-attachments/assets/a245943c-1964-4233-ad4d-690a2432c1d5" />

<img width="1282" height="852" alt="image" src="https://github.com/user-attachments/assets/c808f063-1b7c-4d2d-8057-8fd732487061" />

<img width="1282" height="852" alt="image" src="https://github.com/user-attachments/assets/9379bab3-36d8-44bc-bf36-f160392c1e74" />

<img width="1282" height="852" alt="image" src="https://github.com/user-attachments/assets/d6fe072e-de4e-4c8e-be8d-4aa6e9ac8d12" />

<img width="1282" height="852" alt="image" src="https://github.com/user-attachments/assets/99a41164-f098-4769-b271-45ff54f89c31" />


## What Works Today

| Module | Status |
| --- | --- |
| Tauri 2 + React + TypeScript + Vite shell | ✅ |
| SQLite database with versioned migrations (`PRAGMA user_version` v4) | ✅ |
| Theme system (Light / Dark / System) with persistence | ✅ |
| i18n (Türkçe / English) | ✅ |
| Dashboard with live system, task & reminder metrics | ✅ |
| Settings page (theme, language, sidebar state, minimize-to-tray) | ✅ |
| **Tasks** (List, Kanban drag-drop, Eisenhower Matrix, Timeline, Subtasks, Tags, Recurrence) | ✅ |
| **Reminders & System Tray** (Background scheduler, Windows Toast, Modal/Sound/Fullscreen, Snooze, Log) | ✅ |
| **Calendar** (Month / Week / Day views, drag-drop rescheduling, filters) | ✅ |
| **Notes** (Markdown editor + live preview, folders, daily notes, templates, FTS5 search, `[[wiki-links]]` backlinks, task links) | ✅ |
| **Habits** (Daily/weekly habits, streak tracking, 28-day activity grid) | ✅ |
| Learn (FSRS spaced repetition) | ⏳ Phase 4 |
| Visual Automation Engine | ⏳ Phase 5 |
| Daily Info Widgets | ⏳ Phase 6 |
| Custom Theme Editor & Multi-Dashboard | ⏳ Phase 7 |
| Packaging & Windows Installer | ⏳ Phase 8 |

---

## Getting Started

### Prerequisites

- Node.js 20+
- `pnpm`
- Rust (stable, edition 2024)
- Visual Studio C++ Build Tools (on Windows)
- WebView2 Runtime (pre-installed on Windows 11)

### Run Locally

```bash
pnpm install
pnpm tauri dev      # Launch desktop app in dev mode
pnpm tauri build    # Build production binary & installer
```

### Useful Scripts

| Command | Description |
| --- | --- |
| `pnpm dev` | Run Vite frontend dev server only |
| `pnpm typecheck` | TypeScript type checking |
| `pnpm test` | Run Vitest unit tests |
| `pnpm build` | Build production frontend into `dist/` |
| `cargo test` (in `src-tauri/`) | Run Rust unit tests |

---

## Architecture

```
src/                        React + TypeScript frontend
├─ components/layout/       AppShell, Sidebar, Topbar, ThemeToggle, LanguageSwitch
├─ components/ui/           PageHeader, SectionCard, StatCard, Badge
├─ pages/                   Dashboard, Tasks, Calendar, Settings, NotFound
├─ stores/                  Zustand stores (settingsStore, taskStore)
├─ i18n/                    i18next setup + tr / en locales
├─ theme/                   Theme resolution & CSS variable switching
├─ lib/                     api.ts (typed Tauri invoke wrappers), types.ts, format.ts
└─ styles/                  theme.css, base.css, layout.css, pages.css, tasks.css

src-tauri/                  Rust / Tauri 2 backend
├─ src/lib.rs               App setup, SQLite init, command registration
├─ src/state.rs             AppState (Mutex<Connection>, db_path)
├─ src/settings.rs          Validated AppSettings persistence
├─ src/task.rs              Tasks, subtasks, categories, tags, reminders, recurrence
├─ src/db/                  SQLite connection & versioned migrations
└─ src/commands/            Tauri IPC handlers (app, settings, tasks)
```

Database file location on Windows:

```text
%APPDATA%\com.tasque.app\tasque.db
```

---

## License

MIT — see [LICENSE](LICENSE).
