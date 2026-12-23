# Tasque


<img width="1282" height="852" alt="image" src="https://github.com/user-attachments/assets/69dc7eee-cc10-43fc-83c4-27ecc51b6065" />


<img width="1282" height="852" alt="image" src="https://github.com/user-attachments/assets/476bc558-b957-4bb5-92bd-053c19288c76" />

**Local-first, offline-first, open-source personal management and productivity center.**

Built with **Tauri 2 (Rust)**, **React 19**, **TypeScript**, **Vite 8**, and **SQLite** (`rusqlite`).
All data is stored exclusively in a local SQLite database on your device.

> **Status:** Phase 1 (Foundation) is complete and Phase 2 (Tasks & Calendar MVP) is wired up with a working Rust persistence layer and React UI.

---

## What Works Today

| Module | Status |
| --- | --- |
| Tauri 2 + React + TypeScript + Vite shell | ✅ |
| SQLite database with versioned migrations (`PRAGMA user_version`) | ✅ |
| Theme system (Light / Dark / System) with persistence | ✅ |
| i18n (Türkçe / English) | ✅ |
| Dashboard with live system & database metrics | ✅ |
| Settings page (theme, language, sidebar state) | ✅ |
| **Tasks** (List & Kanban views, CRUD, priorities, statuses, categories, subtasks, filters) | ✅ MVP |
| **Calendar** (monthly grid by due date, day detail, quick task creation) | ✅ MVP |
| Rust backend commands for Reminders, Tags & Recurrence Rules | 🚧 Backend ready |
| Notes (Markdown + FTS5) & Habits | ⏳ Phase 3 |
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
