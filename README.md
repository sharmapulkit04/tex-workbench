# TEX Workbench

A standalone macOS desktop application for debugging Java applications. Upload production log files, and TEX Workbench renders an interactive trace viewer — a waterfall tree showing method call hierarchies where you click any method to see its arguments, return value, and exceptions.

No servers to configure. No browser tabs to manage. Double-click the app and start debugging.

---

## Table of Contents

- [What It Does](#what-it-does)
- [Quick Start](#quick-start)
- [Installation](#installation)
  - [Pre-built DMG (End Users)](#pre-built-dmg-end-users)
  - [From Source (Developers)](#from-source-developers)
- [Usage](#usage)
  - [Opening Log Files](#opening-log-files)
  - [Browsing Traces](#browsing-traces)
  - [Waterfall Tree](#waterfall-tree)
  - [Span Detail Panel](#span-detail-panel)
  - [Keyboard Shortcuts](#keyboard-shortcuts)
  - [Dark Mode](#dark-mode)
- [How It Works](#how-it-works)
  - [Architecture Overview](#architecture-overview)
  - [Startup Sequence](#startup-sequence)
  - [Data Flow](#data-flow)
  - [Bridge Abstraction](#bridge-abstraction)
  - [Python Backend](#python-backend)
  - [Electron Main Process](#electron-main-process)
  - [React Renderer](#react-renderer)
- [Project Structure](#project-structure)
- [Building & Packaging](#building--packaging)
  - [Development Mode](#development-mode)
  - [Building a Release DMG](#building-a-release-dmg)
  - [How Packaging Works](#how-packaging-works)
- [Component Reference](#component-reference)
- [API Contract](#api-contract)
- [Troubleshooting](#troubleshooting)

---

## What It Does

TEX Workbench takes Java application log files (produced by the TEX tracing library) and turns them into an interactive debugging experience:

1. **Upload** a `.log`, `.txt`, or `.gz` file containing TEX trace output
2. **Browse** all traces in the file — each trace represents one top-level method call and everything it called
3. **Explore** the call tree as a waterfall visualization — see which methods called which, how long each took, and where errors occurred
4. **Inspect** any method call in detail — its arguments, return value, exceptions, and stack trace

The key insight: TEX Workbench lets you see *exactly* what happened inside your Java application at runtime, with the same level of detail you'd get from a debugger, but applied to production log files after the fact.

---

## Quick Start

```bash
# For end users: install the .dmg and double-click TEX Workbench
# (Right-click → Open on first launch to bypass macOS Gatekeeper)

# For developers who want to run from source:
git clone <repo-url> && cd tex-workbench
npm install
npm run dev:web      # browser mode with mock data (no Python needed)
npm run dev          # full Electron mode (requires: pip3 install tex-parse)

# To build a standalone .dmg (Apple Silicon):
pip3 install tex-parse pyinstaller
npm run release      # produces release/TEX Workbench-1.0.0-arm64.dmg
```

---

## Installation

### Pre-built DMG (End Users)

Requires **macOS 12 (Monterey)** or later. The pre-built DMG is for **Apple Silicon** (M1/M2/M3/M4) Macs. For Intel Macs, build from source with `npm run release`.

1. Download `TEX Workbench-x.x.x-arm64.dmg` from the releases page
2. Open the DMG and drag **TEX Workbench** to your Applications folder
3. Launch TEX Workbench from Applications

> **First launch on macOS:** You'll see *"TEX Workbench can't be opened because Apple cannot check it for malicious software."* This is normal for unsigned apps. **Right-click** the app in Applications, click **Open**, then click **Open** again in the confirmation dialog. You only need to do this once — subsequent launches work normally.

That's it. The Python backend is bundled inside the app — no Python installation needed. On first launch, the app automatically creates `~/.tex-workbench/` and its SQLite database.

### From Source (Developers)

**Prerequisites:**

| Requirement | Version | Check | Install |
|-------------|---------|-------|---------|
| Node.js | 18+ | `node --version` | `brew install node` |
| Python | 3.10+ | `python3 --version` | `brew install python` |
| tex-parse | latest | `python3 -c "import tex_parse"` | `pip3 install tex-parse` |

```bash
git clone <repo-url>
cd tex-workbench
npm install
```

**Run in development mode** (mock data, no Python needed):
```bash
npm run dev:web      # opens in browser with mock data
```

**Run in development mode** (full Electron + Python):
```bash
npm run dev          # requires tex-parse: pip3 install tex-parse
```

---

## Usage

### Opening Log Files

On first launch, you'll see an empty trace list with an **"Open log file"** button in the sidebar. Click it to get started.

1. Click **"Open log file"** in the sidebar (or press `Cmd+O`)
2. Select a `.log`, `.txt`, or `.gz` file containing TEX trace output
3. Wait for parsing to complete — a progress indicator shows during loading
4. The sidebar shows the loaded file name, trace count, and span count
5. If some lines couldn't be parsed, a warning shows the skipped count

You can load multiple files — traces accumulate across sessions in `~/.tex-workbench/traces.db`. Click **"Clear all traces"** to reset, or delete the database file directly to start fresh.

### Browsing Traces

After loading a file, the main area shows a **trace list** — a table of every traced method call:

| Column | Description |
|--------|-------------|
| Status | Colored badge: green (OK), red (ERROR), amber (INCOMPLETE) |
| Root Method | The top-level method that was called, e.g. `OrderService.createOrder()` |
| Thread | The Java thread name |
| Spans | Total number of method calls in the trace |
| Duration | How long the trace took, with a proportional bar |
| Trace ID | First 8 characters of the trace identifier |

**Filtering:** Use the search box to filter by class name, method name, or trace ID. Use the status buttons (ALL / OK / ERROR / INCOMPLETE) to show only traces with a specific status.

**Sorting:** Click any column header to sort. Click again to reverse direction.

Click a trace to open its waterfall view.

### Waterfall Tree

The waterfall view shows the complete call hierarchy of a trace. Each row is a method call:

```
[▶] [●]  ClassName.methodName(Types)   [========   ]  245.0ms   38%
 │   │   │                               │             │          │
 │   │   method signature                duration bar  duration   percentage
 │   │   indented by depth               colored       formatted  (shown if ≥5%)
 │   status dot (green/red/amber)
 collapse toggle (▶ collapsed, ▼ expanded)
```

**Interactions:**
- **Click** a row to see its full detail in the right panel
- **Click the toggle** (▶/▼) to collapse/expand a method's children
- **Double-click** a row to enter focus mode (collapses everything except the selected branch)
- **"← Traces"** button returns to the trace list

The waterfall is virtualized — it handles traces with thousands of spans smoothly.

### Span Detail Panel

When you click a span in the waterfall, the detail panel opens on the right showing everything about that method call:

**Header:** Method name, fully-qualified class name, span ID, depth, thread name, duration, and status badge. If the span was truncated, an amber warning is shown.

**Breadcrumb:** A clickable path showing how you got here:
```
OrderService.createOrder > PaymentService.chargeCustomer > StripeAdapter.charge
```
Click any breadcrumb to jump to that span.

**Tabs:**

- **Arguments** — Each parameter with its name, type, and value. Complex values (JSON objects, arrays) are shown as collapsible trees. Primitives are color-coded: strings in green, numbers in blue, booleans in purple, null in gray.

- **Return** — The method's return value. JSON objects are shown as collapsible trees. `void` methods show a dimmed label. Methods that haven't returned (INCOMPLETE) or threw exceptions show appropriate messages.

- **Exception** — Only shown when the method threw an exception. Shows the exception type, message, and full stack trace. Lines matching traced classes are highlighted for easy identification.

**Children:** Below the tabs, a list of the method's direct children. Click any child to navigate to it.

### Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Cmd+O` | Open file dialog |
| `Cmd+[` | Back to trace list from waterfall |
| `Escape` | Deselect span, then deselect trace (layered) |
| `↑` / `↓` | Navigate traces or spans |
| `←` / `→` | Collapse / expand children in waterfall |
| `Enter` | Open selected trace / load span detail |

### Dark Mode

Click the theme toggle button in the sidebar to switch between light and dark themes. The app remembers your preference.

---

## How It Works

### Architecture Overview

TEX Workbench is an Electron desktop app with a Python backend — but from the user's perspective, it's a single application. Here's how the pieces fit together:

```
┌─────────────────────────────────────────────────────────────────┐
│                    TEX Workbench.app                            │
│                                                                 │
│  ┌──────────────────────┐    ┌────────────────────────────────┐ │
│  │  Electron Main       │    │  Python Backend                │ │
│  │  Process              │    │  (tex-parse FastAPI)           │ │
│  │                      │    │                                │ │
│  │  • Spawns Python     │───>│  • Parses log files            │ │
│  │  • File dialogs      │    │  • Stores traces in SQLite     │ │
│  │  • Window management │    │  • Serves REST API             │ │
│  │  • IPC bridge        │    │  • Runs on localhost:<port>    │ │
│  └──────────┬───────────┘    └──────────────┬─────────────────┘ │
│             │                               │                   │
│             │ IPC (port, file paths)        │ HTTP (JSON)       │
│             │                               │                   │
│  ┌──────────▼───────────────────────────────▼─────────────────┐ │
│  │  React Renderer                                            │ │
│  │                                                            │ │
│  │  ┌──────────┐  ┌──────────────────┐  ┌──────────────────┐  │ │
│  │  │ Sidebar  │  │ Main Area        │  │ Detail Panel     │  │ │
│  │  │          │  │                  │  │                  │  │ │
│  │  │ Upload   │  │ Trace List       │  │ Span Header      │  │ │
│  │  │ File     │  │    OR            │  │ Breadcrumb       │  │ │
│  │  │ Info     │  │ Waterfall Tree   │  │ Args / Return /  │  │ │
│  │  │ Clear    │  │                  │  │ Exception Tabs   │  │ │
│  │  │          │  │                  │  │ Children List    │  │ │
│  │  └──────────┘  └──────────────────┘  └──────────────────┘  │ │
│  └────────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
```

**Three rules govern the architecture:**

1. **Python owns the database.** The Electron process never touches SQLite directly. All data goes through the Python REST API.
2. **The React renderer never calls Electron APIs directly.** Everything goes through a "bridge" module that abstracts the data source.
3. **In development, the bridge returns mock data.** The entire UI works in a browser without Electron or Python.

### Startup Sequence

When the user launches TEX Workbench:

```
1. macOS launches Electron
2. Electron main process starts
3. Main ensures ~/.tex-workbench/ directory exists (creates it on first launch)
4. Main finds a free TCP port (random available port)
5. Main spawns the bundled Python binary:
     <app>/Contents/Resources/tex-parse-api/tex-parse-api --port <port> --db ~/.tex-workbench/traces.db
6. Main polls GET http://127.0.0.1:<port>/health every 300ms
7. Once Python responds with { "status": "ok" }, the server is ready
8. Main creates the BrowserWindow and loads the React renderer
9. Main passes the port number to the renderer via IPC (through preload script)
10. React renderer initializes and can now call the Python API
11. On quit: Electron kills the Python process and exits
```

In **development mode**, step 4 uses system Python instead:
```
python3 -m tex_parse.api --port <port> --db ~/.tex-workbench/traces.db
```

In **browser-only dev mode** (`npm run dev:web`), steps 3-6 are skipped entirely and the mock bridge provides all data.

### Data Flow

```
User clicks "Open log file"
  → bridge.openFileDialog()
  → [Electron] native file dialog → returns file path
  → bridge.loadFile(path)
  → [Python] POST /traces/load { file_path: "/path/to/app.log" }
  → Python parses file, stores in SQLite
  → Returns { trace_count: 6, span_count: 42, ... }
  → bridge.listTraces()
  → [Python] GET /traces
  → Returns TraceSummary[] → rendered in TraceList

User clicks a trace
  → dispatch({ type: 'SELECT_TRACE', traceId })
  → useEffect fires → bridge.getTraceTree(traceId)
  → [Python] GET /traces/{id}/tree
  → Returns lightweight TreeNode tree (no args, no return values)
  → Tree is flattened to FlatSpanRow[] → rendered in WaterfallView

User clicks a span in the waterfall
  → dispatch({ type: 'SELECT_SPAN', spanId })
  → useEffect fires → bridge.getSpanDetail(traceId, spanId)
  → [Python] GET /traces/{id}/spans/{spanId}
  → Returns full SpanDetailResponse (args, return, exception, parent, children)
  → Rendered in SpanDetail panel
```

The key performance insight: the tree endpoint (`/tree`) returns a lightweight structure with just names and durations — fast to fetch and render. Full detail (arguments, return values, exceptions) is only fetched when the user clicks a specific span.

### Bridge Abstraction

The bridge is the single point of contact between the React UI and the data source. It's an interface with two implementations:

```typescript
interface Bridge {
  openFileDialog(): Promise<string | null>;
  loadFile(filePath: string): Promise<LoadResponse>;
  listTraces(): Promise<TraceSummary[]>;
  getTraceTree(traceId: string): Promise<TraceTree>;
  getSpanDetail(traceId: string, spanId: string): Promise<SpanDetailResponse>;
  clearTraces(): Promise<void>;
}
```

**`bridge.electron.ts`** — Production implementation. Calls `window.electronAPI` for file dialogs and IPC, makes `fetch()` calls to the Python backend at `http://127.0.0.1:<port>`.

**`bridge.mock.ts`** — Development implementation. Returns realistic mock data (6 traces with full hierarchies, span details with args/returns/exceptions). `loadFile()` simulates a 1-second delay.

**`bridge/index.ts`** — Auto-selects: if `window.electronAPI` exists, use the Electron bridge; otherwise, use the mock bridge.

This means:
- `npm run dev:web` → mock bridge → full UI works in any browser
- `npm run dev` → Electron bridge → connects to real Python backend
- Packaged `.app` → Electron bridge → connects to bundled Python binary

### Python Backend

The Python backend is a FastAPI server provided by the `tex-parse` package. It:

1. Accepts log files via POST, parses TEX trace format, stores structured data in SQLite
2. Serves a REST API for querying traces, trees, and span details
3. Runs on localhost on a random port — never exposed to the network

**Endpoints:**

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/health` | Health check (used during startup polling) |
| POST | `/traces/load` | Parse a log file and store traces |
| GET | `/traces` | List all trace summaries |
| GET | `/traces/{id}/tree` | Get lightweight call tree (for waterfall) |
| GET | `/traces/{id}/spans/{sid}` | Get full span detail (for detail panel) |
| DELETE | `/traces` | Clear all traces |

The database lives at `~/.tex-workbench/traces.db`. The directory and database are created automatically on first launch. Traces from multiple files accumulate across sessions — use "Clear all traces" in the sidebar to reset, or delete the file directly.

### Electron Main Process

Three files make up the main process:

**`main.ts`** — Creates the application window, initializes the Python server, registers IPC handlers, loads the renderer.

**`pythonServer.ts`** — Manages the Python process lifecycle:
- Finds a free port
- In dev: finds `python3` or `python` on the system
- In prod: uses the bundled PyInstaller binary at `<app>/Contents/Resources/tex-parse-api/tex-parse-api`
- Polls `/health` until ready (30-second timeout)
- Captures stderr for error reporting
- Kills the process on app quit

**`ipc.ts`** — Three IPC handlers:
- `get-api-port` → returns the port number the Python server is running on
- `get-startup-error` → returns error message if Python failed to start
- `open-file-dialog` → shows native macOS file picker

### React Renderer

The React app uses:

- **React Context + useReducer** for global state management (`AppContext.tsx`)
- **react-window** for virtualized lists (both trace list and waterfall handle 1000+ rows)
- **Flat array rendering** for the waterfall tree (the recursive tree is flattened before rendering — never recursive React components)
- **CSS variables** for theming (light + dark mode via `data-theme` attribute)
- **Resizable panels** for the three-panel layout

State shape:
```
{
  isLoading        — file upload in progress
  loadedFile       — name, trace count, span count, skipped count
  loadError        — error message from failed upload
  traces           — TraceSummary[] for the list
  selectedTraceId  — currently selected trace
  traceTree        — TreeNode tree for the waterfall
  selectedSpanId   — currently selected span
  spanDetail       — full SpanDetailResponse for the detail panel
  spanDetailLoading — loading state for span fetch
}
```

---

## Project Structure

```
tex-workbench/
├── electron/                    # Electron main process
│   ├── main/
│   │   ├── main.ts              # App lifecycle, window creation
│   │   ├── pythonServer.ts      # Python process management (dev + prod)
│   │   └── ipc.ts               # IPC handlers (port, file dialog, errors)
│   └── preload/
│       └── preload.ts           # contextBridge (exposes IPC to renderer)
│
├── src/                         # React renderer
│   ├── components/
│   │   ├── App.tsx              # Root: three-panel layout, effects, shortcuts
│   │   ├── Sidebar/
│   │   │   ├── Sidebar.tsx      # Sidebar container
│   │   │   └── UploadZone.tsx   # File upload, loading states, file info
│   │   ├── TraceList/
│   │   │   ├── TraceList.tsx    # Virtualized trace table (react-window)
│   │   │   ├── TraceFilters.tsx # Search + status filter buttons
│   │   │   └── TraceRow.tsx     # Single trace row
│   │   ├── Waterfall/
│   │   │   ├── WaterfallView.tsx # Core: flattened tree + react-window
│   │   │   ├── WaterfallHeader.tsx # Back button, summary, view toggle
│   │   │   └── SpanRow.tsx      # Single span row (28px, indented)
│   │   ├── SpanDetail/
│   │   │   ├── SpanDetail.tsx   # Container, tabs, loading state
│   │   │   ├── SpanHeader.tsx   # Method name, FQCN, metadata, status
│   │   │   ├── Breadcrumb.tsx   # Clickable call path
│   │   │   ├── ArgsTab.tsx      # Parameters with typed values
│   │   │   ├── ReturnTab.tsx    # Return value display
│   │   │   ├── ExceptionTab.tsx # Exception type, message, stack trace
│   │   │   └── ChildrenList.tsx # Direct children (clickable)
│   │   └── shared/
│   │       ├── StatusBadge.tsx  # Colored [● STATUS] badge
│   │       ├── DurationBar.tsx  # Proportional duration bar
│   │       ├── JsonTreeViewer.tsx # Collapsible JSON renderer
│   │       └── ResizablePanel.tsx # Draggable panel divider
│   ├── bridge/
│   │   ├── types.ts             # Bridge interface definition
│   │   ├── bridge.mock.ts      # Mock data (6 traces, full detail)
│   │   ├── bridge.electron.ts  # Real fetch() to Python API
│   │   └── index.ts            # Auto-selects mock vs electron
│   ├── context/
│   │   └── AppContext.tsx       # useReducer + React Context
│   ├── types/
│   │   └── index.ts            # All TypeScript interfaces
│   ├── utils/
│   │   ├── format.ts           # formatDuration, shortClassName, etc.
│   │   ├── format.test.ts      # Unit tests
│   │   ├── flatten.ts          # flattenTree, countErrors, findPathToSpan
│   │   └── flatten.test.ts     # Unit tests
│   ├── global.css              # CSS variables, theme, reset
│   ├── index.html              # HTML entry point
│   └── main.tsx                # React entry point
│
├── pyinstaller/                 # Python bundling
│   ├── run_api.py              # PyInstaller entry point
│   └── tex-parse-api.spec      # PyInstaller build spec
│
├── scripts/
│   ├── build-release.sh        # One-shot build script
│   └── fix-permissions.js      # electron-builder afterPack hook
│
├── build/
│   └── entitlements.mac.plist  # macOS code signing entitlements
│
├── electron-builder.yml         # electron-builder packaging config
├── electron.vite.config.ts      # electron-vite build config
├── package.json
├── tsconfig.json
└── tsconfig.node.json
```

---

## Building & Packaging

### Development Mode

```bash
# Browser only (mock data, fastest iteration — no Python needed):
npm run dev:web

# Full Electron + Python backend (requires: pip3 install tex-parse):
npm run dev

# Run tests:
npm test
```

### Building a Release DMG

**One command does everything:**

```bash
npm run release
```

This runs `scripts/build-release.sh` which:

1. **Checks prerequisites** — verifies Python 3.10+, Node.js 18+, tex-parse, PyInstaller are installed (installs missing Python packages automatically)
2. **Builds the Python binary** — runs PyInstaller to bundle `tex_parse.api` into a standalone executable at `pyinstaller/dist/tex-parse-api/tex-parse-api`
3. **Builds the Electron app** — runs `electron-vite build` to compile TypeScript and bundle the renderer
4. **Packages the DMG** — runs `electron-builder` which:
   - Copies the Electron build output
   - Copies the PyInstaller binary as `extraResources`
   - Runs `fix-permissions.js` to `chmod +x` all binaries
   - Produces `release/TEX Workbench-1.0.0-arm64.dmg`

**For faster testing** (unpacked `.app` instead of `.dmg`):
```bash
npm run release:dir
# then: open "release/mac-arm64/TEX Workbench.app"
```

**Individual steps** (if you need more control):
```bash
npm run build:python    # just PyInstaller
npm run build:electron  # just electron-vite
npm run pack            # PyInstaller + electron-vite + electron-builder
npm run pack:dir        # same but unpacked .app
```

### How Packaging Works

The packaging pipeline turns a three-part system (Electron + React + Python) into a single `.app` that needs nothing installed:

```
                                    ┌──────────────────────────────────┐
npm run release                     │  TEX Workbench.app               │
                                    │                                  │
  PyInstaller                       │  Contents/                       │
  ┌──────────────────┐              │    MacOS/                        │
  │ tex_parse.api    │──────────>   │      TEX Workbench  (Electron)   │
  │ + uvicorn        │   bundled    │    Resources/                    │
  │ + fastapi        │   binary     │      tex-parse-api/             │
  │ + sqlite3        │              │        tex-parse-api  (Python)  │
  │ + all deps       │              │        _internal/               │
  └──────────────────┘              │          (Python stdlib, libs)   │
                                    │      app.asar                   │
  electron-vite                     │        (React UI bundle)        │
  ┌──────────────────┐              │    Frameworks/                   │
  │ React app        │──────────>   │      Electron Framework.framework│
  │ TypeScript       │   bundled    │                                  │
  │ CSS              │   assets     └──────────────────────────────────┘
  └──────────────────┘
```

**At runtime in the packaged app:**
- Electron starts and looks for `tex-parse-api` in `process.resourcesPath + '/tex-parse-api/tex-parse-api'`
- This is the PyInstaller binary — it contains a complete Python interpreter and all dependencies
- No system Python needed. No pip. No virtual environments.

---

## Component Reference

### Shared Components

| Component | Purpose | Props |
|-----------|---------|-------|
| `StatusBadge` | Colored `[● OK]` / `[● ERROR]` / `[● INCOMPLETE]` badge | `status: string`, `size?: 'default' \| 'small'` |
| `DurationBar` | Thin (3px) proportional bar colored by status | `durationNanos`, `totalNanos`, `status` |
| `JsonTreeViewer` | Collapsible JSON renderer for args/return values | `data: any` — handles JSON strings, objects, primitives |
| `ResizablePanel` | Draggable divider between panels | `direction`, `initialSize`, `minSize`, `maxSize`, `side` |

### Layout

```
┌──────────────────┬────────────────────────────────────┬──────────────────────┐
│                  │                                    │                      │
│   SIDEBAR        │        MAIN AREA                   │   DETAIL PANEL       │
│  (260px, resize) │       (flexible)                   │   (360px, resize)    │
│                  │                                    │                      │
│  Upload button   │  Trace list (no trace selected)    │  Span detail:        │
│  File info       │    OR                              │   Header + FQCN      │
│  Clear all       │  Waterfall (trace selected)        │   Breadcrumb         │
│                  │                                    │   Args / Return /    │
│                  │                                    │   Exception tabs     │
│                  │                                    │   Children list      │
│                  │                                    │                      │
└──────────────────┴────────────────────────────────────┴──────────────────────┘
```

- Detail panel is hidden (width 0) until a span is selected
- Panel dividers are draggable
- Main area shows EITHER trace list OR waterfall, never both

---

## API Contract

The Python backend API contract (all endpoints the React app calls through the bridge):

### Trace Endpoints

| Method | Endpoint | Request | Response | Used By |
|--------|----------|---------|----------|---------|
| GET | `/health` | — | `{ status: "ok" }` | Startup polling |
| POST | `/traces/load` | `{ file_path, trace_filter? }` | `{ trace_count, span_count, trace_ids, skipped_count }` | UploadZone |
| GET | `/traces` | `?tag=key1&tag=key2` (optional) | `TraceSummary[]` | TraceList |
| GET | `/traces/{id}` | — | `TraceResponse` (full trace with all spans) | — |
| GET | `/traces/{id}/tree` | — | `{ trace_id, status, duration_nanos, root: TreeNode }` | WaterfallView |
| GET | `/traces/{id}/spans/{sid}` | — | `SpanDetailResponse` (full detail) | SpanDetail |
| DELETE | `/traces` | — | — | Clear all button |

### Domain Key Configuration Endpoints

Domain keys define business-relevant identifiers (like `customerId`, `orderId`) that are automatically extracted from trace arguments and stored as searchable tags on traces.

| Method | Endpoint | Request | Response | Purpose |
|--------|----------|---------|----------|---------|
| GET | `/config/domain-keys` | — | `DomainKeyResponse[]` | List all configured domain keys |
| POST | `/config/domain-keys` | `{ key_name, aliases? }` | `DomainKeyResponse` (201) | Add a new domain key |
| DELETE | `/config/domain-keys/{key_name}` | — | 204 | Remove a domain key |
| POST | `/config/domain-keys/re-extract` | — | `{ traces_processed, keys_found }` | Re-scan all traces to extract domain key values |

### Key Types

- **TraceSummary** — trace_id, root_class, root_method, thread_name, status (OK/ERROR/INCOMPLETE), span_count, duration_nanos, tags
- **TraceResponse** — trace_id, status, thread_name, started_at, ended_at, duration_nanos, root (SpanResponse tree), tags
- **TreeNode** — span_id, class_name, method_name, status, duration_nanos, children[] (lightweight, no args)
- **SpanDetailResponse** — everything: args, param_types, param_names, return_value, exception_type/message/stack, parent, children_summary, truncated flag
- **DomainKeyRequest** — key_name (required), aliases (optional string array)
- **DomainKeyResponse** — key_name, aliases
- **ReExtractResponse** — traces_processed (count), keys_found (map of key_name → occurrence count)

**Tags** are `Record<string, string[]> | null` — a map of domain key names to extracted values. For example: `{ "customerId": ["CUST-4872"], "orderId": ["ORD-20240301-7829"] }`. Tags appear on `TraceSummary` and `TraceResponse` and can be used to filter traces via the `?tag=` query parameter on `GET /traces`.

All timestamps are in **nanoseconds**. The `formatDuration` utility converts: ns → us → ms → s.

---

## Troubleshooting

### "tex-parse not found" on startup (dev mode)

```bash
pip3 install tex-parse
```

### Python server fails to start

Check the terminal output for `[python]` prefixed errors. Common causes:
- Port conflict (restart the app — it picks a random port)
- Corrupted database — delete `~/.tex-workbench/traces.db` and restart
- Missing Python dependencies — `pip3 install tex-parse`

### Packaged app won't open (macOS security)

macOS Gatekeeper blocks unsigned apps on first launch. The fastest workaround:

1. **Right-click** TEX Workbench in Applications (or Ctrl+click)
2. Click **Open** from the context menu
3. Click **Open** in the confirmation dialog

This bypasses Gatekeeper for this app permanently — subsequent launches work normally with a regular double-click. Alternatively, go to **System Settings > Privacy & Security** and click "Open Anyway."

### Build fails at PyInstaller step

```bash
# Ensure PyInstaller is installed:
pip3 install pyinstaller

# Ensure tex-parse is importable:
python3 -c "import tex_parse; print(tex_parse.__file__)"

# Try building manually to see full output:
cd pyinstaller && python3 -m PyInstaller tex-parse-api.spec --noconfirm
```

### UI shows but no data loads (Electron mode)

The Python server may have failed silently. Check:
1. The Electron DevTools console (`View > Toggle Developer Tools`) for error messages
2. The terminal where you ran `npm run dev` for `[python]` errors
3. Try the backend manually: `python3 -m tex_parse.api --port 9120` then visit `http://127.0.0.1:9120/health`

### Waterfall is slow with very large traces

If a trace has 10,000+ spans, the initial flatten + render may lag. The waterfall uses `react-window` virtualization so scrolling is always smooth, but the initial flatten computation scales linearly with span count. Collapse large subtrees to improve responsiveness.
