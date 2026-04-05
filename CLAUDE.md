# TEX Workbench — Complete Implementation Guide

## How to Execute This

### Setup: One Agent, Sequential Tasks

Use **Claude Code** (CLI). One agent is sufficient — this is a single frontend codebase with no parallelism needed. The backend is already built.

**Prerequisites on your machine:**
- Node.js 18+
- Python 3.10+ with `tex-parse` installed (the FastAPI API must work: `python -m tex_parse.api --port 9120`)
- Claude Code installed (`brew install claude-code` or `npm install -g @anthropic-ai/claude-code`)
- Claude Pro or Max subscription

### Step-by-step execution:

```
1. Create an empty directory:
   mkdir tex-workbench && cd tex-workbench

2. Place this file as CLAUDE.md in the root:
   cp <this-file> CLAUDE.md

3. Place the openapi.json (provided separately) in the root:
   cp openapi.json ./openapi.json

4. Start Claude Code:
   claude

5. Give it the first task (see "Execution Tasks" section at the bottom).
   After each task completes, review the output, run the app, then
   give it the next task.

6. Use /clear between major tasks to keep context fresh.
```

### How the tasks are structured:

There are **7 tasks** at the bottom of this document. Give them to Claude Code one at a time, in order. Each task is self-contained — it says exactly what to build and what the output should look like. Do NOT give all 7 at once. After each task:
- Run `npm run dev` and verify it works
- Note any issues
- Start the next task with "Fix these issues first: ..." if needed

---

## Project Overview

TEX Workbench is a local Electron desktop app for debugging Java applications. Users upload production log files, the app sends them to an already-built Python backend (tex-parse FastAPI server) running on localhost, and renders an interactive trace viewer — a waterfall tree showing method call hierarchies where you click any method to see its arguments, return value, and exceptions.

### Architecture

```
User launches app
  → Electron main process starts
  → Main finds a free port, spawns: python -m tex_parse.api --port <port> --db ~/.tex-workbench/traces.db
  → Main polls GET /health until ready
  → Main passes port to React renderer via preload
  → React UI calls fetch("http://127.0.0.1:<port>/...") for all data
  → On quit, Electron kills the Python process
```

**Three rules:**
1. Python owns the database. Electron never touches SQLite.
2. The React renderer never calls Electron APIs directly — everything goes through a `bridge` module.
3. In development, the bridge returns mock data. The entire UI works in a browser without Electron or Python.

### Tech Stack

```
Desktop Shell:     Electron
Backend:           Python FastAPI (already built — tex-parse package)
Main Process:      TypeScript (spawns Python, file dialog, that's it)
UI:                React + TypeScript
Virtualization:    react-window (for large lists)
Build Tool:        electron-vite
```

---

## API Contract

The Python backend API is defined in `openapi.json` at the project root. Here is a summary of every endpoint and its types. **When in doubt, read openapi.json — it is the source of truth.**

### Endpoints

```
GET    /health                                → { status: "ok" }
POST   /traces/load                           → LoadResponse       (body: LoadRequest)
GET    /traces                                → TraceSummary[]     (?tag=key1&tag=key2 optional)
GET    /traces/{trace_id}                     → TraceResponse       (full trace with all spans)
GET    /traces/{trace_id}/tree                → TraceTree           (lightweight, for waterfall)
GET    /traces/{trace_id}/spans/{span_id}     → SpanDetailResponse  (full span, fetched on click)
DELETE /traces                                → clears all traces
GET    /config/domain-keys                    → DomainKeyResponse[]
POST   /config/domain-keys                    → DomainKeyResponse   (body: DomainKeyRequest, 201)
DELETE /config/domain-keys/{key_name}         → 204
POST   /config/domain-keys/re-extract         → ReExtractResponse
```

### TypeScript Interfaces (derived from openapi.json)

```typescript
// ─── Load ────────────────────────────────────────────────────

interface LoadRequest {
  file_path: string;
  trace_filter?: string[] | null;
}

interface LoadResponse {
  trace_count: number;
  span_count: number;
  trace_ids: string[];
  skipped_count: number;
}

// ─── Trace List ──────────────────────────────────────────────

interface TraceSummary {
  trace_id: string;
  root_class: string;        // FQCN e.g. "com.example.OrderService"
  root_method: string;       // e.g. "createOrder"
  thread_name: string | null;
  status: string;            // "OK" | "ERROR" | "INCOMPLETE"
  span_count: number;
  duration_nanos: number | null;  // nanoseconds
  tags?: Record<string, string[]> | null;  // domain key values extracted from args
}

// ─── Trace Tree (lightweight — no args, no return values) ────

interface TraceTree {
  trace_id: string;
  status: string;
  duration_nanos: number | null;
  root: TreeNode | null;
}

interface TreeNode {
  span_id: string;
  class_name: string;
  method_name: string;
  status: string;
  duration_nanos: number | null;
  children: TreeNode[];
}

// ─── Span Detail (full — fetched on click) ───────────────────

interface SpanDetailResponse {
  trace_id: string;
  span_id: string;
  parent_span_id: string | null;
  class_name: string;
  method_name: string;
  param_types: string[];
  param_names: string[];
  args: any[];                    // mixed: strings, numbers, objects, nulls
  return_value: string | null;    // JSON string, "void", or null
  status: string;
  exception_type: string | null;
  exception_message: string | null;
  exception_stack: string | null;
  depth: number;
  thread_name: string;
  entered_at: number;             // nanoseconds
  exited_at: number | null;
  duration_nanos: number | null;
  truncated: boolean;
  raw_enter: string | null;
  raw_exit: string | null;
  parent: SpanRef | null;         // parent span summary
  children_summary: SpanRef[];    // direct children summaries
}

interface SpanRef {
  span_id: string;
  class_name: string;
  method_name: string;
  status: string;
  duration_nanos: number | null;
}

// ─── Full Trace (GET /traces/{id}) ───────────────────────────

interface TraceResponse {
  trace_id: string;
  status: string;
  thread_name: string;
  started_at: number;
  ended_at: number | null;
  duration_nanos: number | null;
  root: SpanResponse | null;
  tags?: Record<string, string[]> | null;  // domain key values
}

interface SpanResponse {
  trace_id: string;
  span_id: string;
  parent_span_id: string | null;
  class_name: string;
  method_name: string;
  param_types: string[];
  param_names: string[];
  args: any[];
  return_value: string | null;
  status: string;
  exception_type: string | null;
  exception_message: string | null;
  exception_stack: string | null;
  depth: number;
  thread_name: string;
  entered_at: number;
  exited_at: number | null;
  duration_nanos: number | null;
  children: SpanResponse[];
  truncated: boolean;
  raw_enter: string | null;
  raw_exit: string | null;
}

// ─── Domain Keys (configuration) ─────────────────────────────

interface DomainKeyRequest {
  key_name: string;
  aliases?: string[];
}

interface DomainKeyResponse {
  key_name: string;
  aliases: string[];
}

interface ReExtractResponse {
  traces_processed: number;
  keys_found: Record<string, number>;
}

// ─── UI-only (not from API) ──────────────────────────────────

interface FlatSpanRow {
  spanId: string;
  className: string;
  methodName: string;
  status: string;
  durationNanos: number | null;
  depth: number;
  hasChildren: boolean;
  isCollapsed: boolean;
  offsetPercent: number;
  widthPercent: number;
}
```

---

## Project Structure

```
/tex-workbench
  CLAUDE.md                  ← this file
  openapi.json               ← API contract (provided)

  /electron
    /main
      main.ts                ← window creation, app lifecycle
      pythonServer.ts         ← spawn Python, health poll, kill, restart
      ipc.ts                  ← ipcMain: file dialog + port
    /preload
      preload.ts              ← contextBridge

  /src
    /components
      App.tsx                 ← root: three-panel layout, context, effects

      /Sidebar
        Sidebar.tsx
        UploadZone.tsx        ← upload button, loading/complete/error states

      /TraceList
        TraceList.tsx          ← virtualized table (react-window)
        TraceFilters.tsx       ← search input + status toggle buttons
        TraceRow.tsx           ← single row in trace list

      /Waterfall
        WaterfallView.tsx      ← virtualized flat list (react-window) — CORE COMPONENT
        SpanRow.tsx            ← single span row with duration bar
        WaterfallHeader.tsx    ← back button, trace summary, view mode toggle

      /SpanDetail
        SpanDetail.tsx         ← container, loading state, tab switching
        SpanHeader.tsx         ← method name, FQCN, metadata, status, close button
        Breadcrumb.tsx         ← clickable call path from root to current span
        ArgsTab.tsx            ← parameters list with JSON tree values
        ReturnTab.tsx          ← return value display
        ExceptionTab.tsx       ← exception type, message, highlighted stack trace
        ChildrenList.tsx       ← clickable direct children from children_summary

      /shared
        JsonTreeViewer.tsx     ← collapsible JSON renderer (reusable)
        StatusBadge.tsx        ← colored [● STATUS] badge
        DurationBar.tsx        ← thin proportional bar
        ResizablePanel.tsx     ← draggable panel divider

    /context
      AppContext.tsx           ← useReducer + React Context for global state

    /bridge
      types.ts                ← Bridge interface definition
      bridge.mock.ts          ← mock data implementation (for dev)
      bridge.electron.ts      ← real fetch() implementation (for prod)
      index.ts                ← auto-selects mock vs electron based on environment

    /utils
      format.ts               ← formatDuration, shortClassName, shortTraceId, formatSignature
      flatten.ts              ← flattenTree, countErrors, findPathToSpan

    /types
      index.ts                ← all TypeScript interfaces (from API contract above)

    main.tsx
    index.html
    global.css                ← CSS variables, theme (light + dark), reset
  
  package.json
  electron.vite.config.ts
  tsconfig.json
  tsconfig.node.json
```

---

## Design Specification

### Layout

```
┌──────────────────┬────────────────────────────────────┬──────────────────────┐
│                  │                                    │                      │
│   SIDEBAR        │        MAIN AREA                   │   DETAIL PANEL       │
│  (260px min)     │       (flexible)                    │   (320px min)        │
│                  │                                    │                      │
│  Upload button   │  Trace list (when no trace         │  Span detail:        │
│  +               │    is selected)                    │   • Signature        │
│  Loaded file     │    OR                              │   • Breadcrumb       │
│  info            │  Waterfall tree (when a trace      │   • Arguments tab    │
│  +               │    is selected)                    │   • Return tab       │
│  "Clear all"     │                                    │   • Exception tab    │
│  button          │                                    │   • Children list    │
│                  │                                    │                      │
└──────────────────┴────────────────────────────────────┴──────────────────────┘
```

- Detail panel is hidden (width 0) until a span is selected
- Panel dividers are draggable
- Main area shows EITHER trace list OR waterfall, never both

### Design Language

**Aesthetic: IDE-native developer tool.** Think Chrome DevTools, VS Code debug panel. Not a marketing dashboard.

**Typography:**
```
Monospace (all data values):
  "JetBrains Mono", "Fira Code", "SF Mono", "Consolas", monospace

Proportional (UI labels, headings):
  -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif
```

**Colors — CSS variables with light + dark theme support:**
```css
:root {
  --bg-primary: #ffffff;
  --bg-secondary: #f5f5f5;
  --bg-tertiary: #eaeaea;
  --text-primary: #1a1a1a;
  --text-secondary: #666666;
  --text-tertiary: #999999;
  --border-subtle: rgba(0, 0, 0, 0.08);
  --border-medium: rgba(0, 0, 0, 0.15);
  --status-ok-bg: #e6f4ea;
  --status-ok-text: #1a7f37;
  --status-ok-border: #a3d9a5;
  --status-error-bg: #fce8e8;
  --status-error-text: #cc3333;
  --status-error-border: #f0a0a0;
  --status-incomplete-bg: #fff8e1;
  --status-incomplete-text: #b8860b;
  --status-incomplete-border: #f0d070;
  --accent-info: #0969da;
  --accent-info-bg: #ddf4ff;
  --font-mono: "JetBrains Mono", "Fira Code", "SF Mono", "Consolas", monospace;
  --font-sans: -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif;
}

[data-theme="dark"] {
  --bg-primary: #1e1e1e;
  --bg-secondary: #252526;
  --bg-tertiary: #2d2d2d;
  --text-primary: #cccccc;
  --text-secondary: #888888;
  --text-tertiary: #555555;
  --border-subtle: rgba(255, 255, 255, 0.06);
  --border-medium: rgba(255, 255, 255, 0.12);
  --status-ok-bg: #1a3a2a;
  --status-ok-text: #4ec96e;
  --status-ok-border: #2d6a3e;
  --status-error-bg: #3c1e1e;
  --status-error-text: #f87171;
  --status-error-border: #6b2c2c;
  --status-incomplete-bg: #3a2e10;
  --status-incomplete-text: #fbbf24;
  --status-incomplete-border: #6b5520;
  --accent-info: #58a6ff;
  --accent-info-bg: #1a3050;
}
```

**Key design rules:**
- 12-13px body text, 11px secondary. Compact rows. Information density over whitespace.
- Status colors (green/red/amber) on EVERY row — the primary visual language.
- Depth communicated through left-padding indentation, not nested containers.
- Duration always visible in every row.
- Borders are 0.5px and subtle.
- All data values in monospace. Only UI labels in proportional font.

---

## Component Specifications

### Sidebar

No sessions. Just an upload zone.

- **"Open log file" button** → calls `bridge.openFileDialog()` → gets path → calls `bridge.loadFile(path)` → then `bridge.listTraces()`.
- **Loading state:** filename + indeterminate progress bar (the API is synchronous — wait for response).
- **Complete state:** filename, trace count, span count. If `skipped_count > 0`, show subtle warning: "N lines could not be parsed."
- **Error state:** red message, retry button.
- **Multiple loads:** Users can upload more files — traces accumulate in the same database. Show a "Clear all traces" button that calls `bridge.clearTraces()`.

### Trace List

Shown when no trace is selected in the main area.

**Columns:**

| Column | Content | Width | Sortable |
|--------|---------|-------|----------|
| Status | Colored badge (OK/ERROR/INCOMPLETE) | 80px | Yes |
| Root method | `ShortClass.method()` monospace | Flexible | Yes |
| Thread | thread_name, mono, dimmed | 160px | Yes |
| Spans | span_count | 60px | Yes |
| Duration | Formatted + proportional bar | 120px | Yes, default desc |
| Trace ID | First 8 chars, mono, dimmed | 80px | No |

**Filters bar above the table:**
- Text input: searches class name, method name, trace ID prefix. Debounced 200ms.
- Status toggle buttons: ALL / OK / ERROR / INCOMPLETE (multiple active).

**Behavior:**
- **Virtualized** with `react-window` FixedSizeList. Must handle 1000+ traces.
- Click row → select trace → fetch tree → main area switches to waterfall.
- Keyboard: ↑↓ navigate, Enter opens trace.
- Column headers clickable for sort. Arrow indicator shows direction.

### Waterfall Tree — THE CORE COMPONENT

Shown when a trace is selected. Receives `TraceTree` from API.

#### Flat array conversion (critical for performance)

The tree is flattened to an array BEFORE rendering. This is the most important performance decision.

```typescript
function flattenTree(
  node: TreeNode, depth: number, collapsed: Set<string>, traceDuration: number | null
): FlatSpanRow[] {
  const rows: FlatSpanRow[] = [];
  const widthPercent = traceDuration && node.duration_nanos
    ? (node.duration_nanos / traceDuration) * 100 : 0.5;
  rows.push({
    spanId: node.span_id, className: node.class_name, methodName: node.method_name,
    status: node.status, durationNanos: node.duration_nanos, depth,
    hasChildren: node.children.length > 0,
    isCollapsed: collapsed.has(node.span_id),
    offsetPercent: 0, widthPercent,
  });
  if (!collapsed.has(node.span_id)) {
    for (const child of node.children)
      rows.push(...flattenTree(child, depth + 1, collapsed, traceDuration));
  }
  return rows;
}
```

Memoize with `useMemo`. Recompute only when `traceTree` or `collapsed` changes.

#### Header bar
- **Back button:** "← Traces" — returns to trace list.
- **Trace summary:** `ShortClass.method()` + status badge + total duration + span count.
- **View mode toggle:** Tree / Waterfall / Flat.

#### Span row (28px height each)

```
[▶] [●]  ClassName.methodName(Types)   [========   ]  245.0ms   38%
 │   │   │                               │             │          │
 │   │   method signature                duration bar  duration   percentage
 │   │   indented by depth×20px          colored       mono       (only if ≥5%)
 │   status dot (6px, green/red/amber)
 collapse toggle (▶ collapsed, ▼ expanded, only if has children)
```

- **Selected state:** highlighted background + left accent border.
- **Hover:** subtle background change.
- **Percentage badge:** amber background if > 50% of trace.

#### Interactions
- Click row → select span → fetch `getSpanDetail()` → open detail panel.
- Click toggle → collapse/expand children.
- Double-click → focus mode (collapse all except this branch).
- Keyboard: ↑↓ move, ←→ collapse/expand, Enter loads detail, Escape deselects.

### Span Detail Panel

Opens on the right when a span is selected. Shows loading spinner while fetching.

#### Header section
```
ClassName.methodName                          [● OK]
com.example.services.payment.PaymentService
span: span-007 · depth: 3 · thread: http-nio-8080-exec-3 · 98.0ms
```
- If `truncated: true` → amber warning: "Truncated — data may be incomplete."
- Close button (×) → clears span selection, collapses panel.

#### Breadcrumb
```
OrderService.createOrder > PaymentService.chargeCustomer > StripeAdapter.charge
```
Built by walking the `TraceTree` (already in memory) to find the path to current span_id:
```typescript
function findPathToSpan(node: TreeNode, targetId: string): TreeNode[] | null {
  if (node.span_id === targetId) return [node];
  for (const child of node.children) {
    const path = findPathToSpan(child, targetId);
    if (path) return [node, ...path];
  }
  return null;
}
```
Each crumb is clickable → selects that span.

#### Tabs

**Arguments tab** — for each parameter (from `param_names`, `param_types`, `args`):
```
customerId   String
"CUST-4872"

amount   BigDecimal
161.97
```
- Param name in accent color (mono). Type dimmed to the right.
- Value below in a code block. If JSON string → collapsible JsonTreeViewer. If primitive → colored literal (strings green, numbers blue, booleans purple, null gray).
- No parameters → dimmed "No arguments."

**Return tab:**
- JSON string → collapsible tree.
- `"void"` → dimmed text.
- `null` + INCOMPLETE → "Method has not returned yet."
- `null` + ERROR → "No return value — threw exception."

**Exception tab** (only shown if `exception_type` is not null):
- Red-tinted box: exception type (bold mono) + message.
- Stack trace in scrollable code block. Lines matching any traced class name in the current trace should be highlighted (normal color vs dimmed).

#### Children section (below tabs)
Built directly from `SpanDetailResponse.children_summary` — no extra API call:
```
Direct children:
  ● ValidationService.validateOrder         12.0ms    OK
  ● InventoryService.reserveStock           78.0ms    OK
  ● PricingService.calculateTotal            8.0ms    OK
```
Each row clickable → selects that child span.

### Shared Components

**JsonTreeViewer** — collapsible JSON renderer. Handles: valid JSON strings (parse → tree), `"void"` (dimmed keyword), plain strings, numbers, booleans, null, already-parsed objects. Features: expand/collapse toggles, colored primitives, copy button, long string truncation (200 chars + "... (N chars)" expandable). Default: top level expanded, nested collapsed.

**StatusBadge** — `[● OK]` colored badge with dot + text. Background, text, border from CSS status variables. Two sizes: default (headers) and small (rows).

**DurationBar** — thin (3px) horizontal bar. Track: full width, light. Fill: left-aligned, colored by status, width = percentage of parent duration.

**ResizablePanel** — draggable divider between panels. Drag to resize.

---

## Bridge Abstraction

### Interface

```typescript
export interface Bridge {
  openFileDialog(): Promise<string | null>;
  loadFile(filePath: string): Promise<LoadResponse>;
  listTraces(tags?: string[]): Promise<TraceSummary[]>;
  getTraceTree(traceId: string): Promise<TraceTree>;
  getSpanDetail(traceId: string, spanId: string): Promise<SpanDetailResponse>;
  clearTraces(): Promise<void>;
  listDomainKeys(): Promise<DomainKeyResponse[]>;
  addDomainKey(request: DomainKeyRequest): Promise<DomainKeyResponse>;
  removeDomainKey(keyName: string): Promise<void>;
  reExtractDomainKeys(): Promise<ReExtractResponse>;
}
```

### Auto-selection

```typescript
// bridge/index.ts
export const bridge: Bridge =
  typeof window !== 'undefined' && (window as any).electronAPI
    ? electronBridge
    : mockBridge;
```

### Electron implementation

```typescript
class ElectronBridge implements Bridge {
  private baseUrl: string | null = null;

  private async getBaseUrl(): Promise<string> {
    if (!this.baseUrl) {
      const port = await (window as any).electronAPI.getApiPort();
      this.baseUrl = `http://127.0.0.1:${port}`;
    }
    return this.baseUrl;
  }

  async openFileDialog(): Promise<string | null> {
    return (window as any).electronAPI.openFileDialog();
  }

  async loadFile(filePath: string): Promise<LoadResponse> {
    const base = await this.getBaseUrl();
    const res = await fetch(`${base}/traces/load`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ file_path: filePath }),
    });
    if (!res.ok) throw new Error(`Load failed: ${res.status}`);
    return res.json();
  }

  async listTraces(): Promise<TraceSummary[]> {
    const base = await this.getBaseUrl();
    return (await fetch(`${base}/traces`)).json();
  }

  async getTraceTree(traceId: string): Promise<TraceTree> {
    const base = await this.getBaseUrl();
    const res = await fetch(`${base}/traces/${traceId}/tree`);
    if (!res.ok) throw new Error(`Trace not found: ${res.status}`);
    return res.json();
  }

  async getSpanDetail(traceId: string, spanId: string): Promise<SpanDetailResponse> {
    const base = await this.getBaseUrl();
    const res = await fetch(`${base}/traces/${traceId}/spans/${spanId}`);
    if (!res.ok) throw new Error(`Span not found: ${res.status}`);
    return res.json();
  }

  async clearTraces(): Promise<void> {
    const base = await this.getBaseUrl();
    await fetch(`${base}/traces`, { method: 'DELETE' });
  }
}
```

---

## Electron Main Process

### pythonServer.ts

```typescript
import { spawn, ChildProcess } from 'child_process';
import * as net from 'net';

let pythonProcess: ChildProcess | null = null;
let serverPort: number | null = null;

async function findFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.listen(0, '127.0.0.1', () => {
      const port = (server.address() as net.AddressInfo).port;
      server.close(() => resolve(port));
    });
    server.on('error', reject);
  });
}

async function waitForReady(port: number, timeoutMs = 15000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/health`);
      if (res.ok) return;
    } catch { /* not up yet */ }
    await new Promise(r => setTimeout(r, 200));
  }
  throw new Error('Python server failed to start');
}

export async function startPythonServer(dbPath: string): Promise<number> {
  const port = await findFreePort();
  pythonProcess = spawn('python', [
    '-m', 'tex_parse.api', '--port', String(port), '--db', dbPath,
  ], { stdio: ['ignore', 'pipe', 'pipe'] });
  pythonProcess.stderr?.on('data', (chunk) => console.error('[python]', chunk.toString()));
  pythonProcess.on('exit', (code) => console.error(`Python exited: ${code}`));
  await waitForReady(port);
  serverPort = port;
  return port;
}

export function stopPythonServer(): void {
  if (pythonProcess) { pythonProcess.kill(); pythonProcess = null; serverPort = null; }
}

export function getPort(): number | null { return serverPort; }
```

### main.ts

```typescript
import { app, BrowserWindow, ipcMain, dialog } from 'electron';
import { startPythonServer, stopPythonServer, getPort } from './pythonServer';
import * as path from 'path';

let mainWindow: BrowserWindow | null = null;

app.whenReady().then(async () => {
  const dbPath = path.join(app.getPath('home'), '.tex-workbench', 'traces.db');
  try { await startPythonServer(dbPath); } catch (err) { /* show setup screen */ }

  mainWindow = new BrowserWindow({
    width: 1400, height: 900,
    webPreferences: { preload: path.join(__dirname, '../preload/preload.js') },
  });

  ipcMain.handle('get-api-port', () => getPort());
  ipcMain.handle('open-file-dialog', async () => {
    const result = await dialog.showOpenDialog(mainWindow!, {
      properties: ['openFile'],
      filters: [{ name: 'Log Files', extensions: ['log', 'txt', 'gz'] }, { name: 'All', extensions: ['*'] }],
    });
    return result.canceled ? null : result.filePaths[0];
  });
  // Load renderer (dev: vite server, prod: built files)
});

app.on('window-all-closed', () => { stopPythonServer(); app.quit(); });
```

### preload.ts

```typescript
import { contextBridge, ipcRenderer } from 'electron';
contextBridge.exposeInMainWorld('electronAPI', {
  getApiPort: () => ipcRenderer.invoke('get-api-port'),
  openFileDialog: () => ipcRenderer.invoke('open-file-dialog'),
});
```

---

## Utility Functions

```typescript
// utils/format.ts

export function formatDuration(nanos: number | null): string {
  if (nanos == null) return '—';
  if (nanos < 1_000) return `${nanos}ns`;
  if (nanos < 1_000_000) return `${(nanos / 1_000).toFixed(1)}µs`;
  if (nanos < 1_000_000_000) return `${(nanos / 1_000_000).toFixed(1)}ms`;
  return `${(nanos / 1_000_000_000).toFixed(2)}s`;
}

export function shortClassName(fqcn: string): string {
  return fqcn.split('.').pop() || fqcn;
}

export function shortTraceId(id: string): string {
  return id.substring(0, 8);
}

export function formatSignature(className: string, methodName: string, paramTypes?: string[]): string {
  const short = shortClassName(className);
  const params = (paramTypes || []).map(t => t.split('.').pop()).join(', ');
  return `${short}.${methodName}(${params})`;
}
```

```typescript
// utils/flatten.ts

export function flattenTree(
  node: TreeNode, depth: number, collapsed: Set<string>, traceDuration: number | null
): FlatSpanRow[] { /* as defined in waterfall section */ }

export function countErrors(node: TreeNode): number {
  let count = node.status === 'ERROR' ? 1 : 0;
  node.children.forEach(ch => (count += countErrors(ch)));
  return count;
}

export function findPathToSpan(node: TreeNode, targetId: string): TreeNode[] | null {
  if (node.span_id === targetId) return [node];
  for (const child of node.children) {
    const path = findPathToSpan(child, targetId);
    if (path) return [node, ...path];
  }
  return null;
}
```

---

## App State

```typescript
interface AppState {
  isLoading: boolean;
  loadedFile: { name: string; traceCount: number; skippedCount: number } | null;
  loadError: string | null;
  traces: TraceSummary[];
  selectedTraceId: string | null;
  traceTree: TraceTree | null;
  selectedSpanId: string | null;
  spanDetail: SpanDetailResponse | null;
  spanDetailLoading: boolean;
}

type Action =
  | { type: 'LOAD_START' }
  | { type: 'LOAD_SUCCESS'; file: string; result: LoadResponse }
  | { type: 'LOAD_ERROR'; error: string }
  | { type: 'SET_TRACES'; traces: TraceSummary[] }
  | { type: 'SELECT_TRACE'; traceId: string }
  | { type: 'SET_TRACE_TREE'; tree: TraceTree }
  | { type: 'SELECT_SPAN'; spanId: string }
  | { type: 'SET_SPAN_DETAIL'; detail: SpanDetailResponse }
  | { type: 'CLEAR_SPAN' }
  | { type: 'BACK_TO_TRACES' }
  | { type: 'CLEAR_ALL' };
```

Data fetching in `useEffect`:
- `selectedTraceId` changes → `bridge.getTraceTree(id)` → dispatch `SET_TRACE_TREE`
- `selectedSpanId` changes → `bridge.getSpanDetail(traceId, spanId)` → dispatch `SET_SPAN_DETAIL`

---

## Mock Data Requirements

The mock bridge (`bridge.mock.ts`) must include realistic data that exercises all UI states:

**6 TraceSummary entries:**
1. `OrderService.createOrder` — OK, 8 spans, 245ms
2. `PaymentService.processPayment` — ERROR, 4 spans, 1.89s
3. `InventoryService.checkAvailability` — OK, 2 spans, 34ms
4. `NotificationService.sendNotification` — INCOMPLETE, 3 spans, null duration
5. `UserService.authenticateUser` — OK, 6 spans, 89ms (complex JSON args)
6. `SearchService.executeSearch` — ERROR, 2 spans, 5.23s (timeout)

**Trace trees matching those summaries with realistic span hierarchies.**

**SpanDetail mocks including:**
- Real `param_types`, `param_names`, `args` (not empty)
- JSON object args (nested objects, arrays)
- `return_value` as JSON strings, `"void"`, and null
- One span with `truncated: true`
- ERROR spans with `exception_type`, `exception_message`, multiline `exception_stack`
- `parent` and `children_summary` populated correctly

**`loadFile` mock returns after 1 second delay** with `{ trace_count: 6, span_count: 42, trace_ids: [...], skipped_count: 3 }`.

**`openFileDialog` mock returns** `"/Users/dev/logs/app-server-2024-03-01.log"` immediately.

---

## Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| Escape | Deselect span → deselect trace (layered) |
| ↑ / ↓ | Navigate traces or spans |
| ← / → | Collapse / expand children in waterfall |
| Enter | Open selected trace / load span detail |
| Cmd/Ctrl + O | Open file dialog |
| Cmd/Ctrl + [ | Back to trace list from waterfall |

---

## Performance Rules (Non-negotiable)

1. **Virtualized lists.** TraceList and WaterfallView MUST use `react-window`. Never render all rows to DOM.
2. **Flat array for waterfall.** NEVER recursive React components. Flatten tree → array → virtualize.
3. **Lazy span detail.** Tree has no args/return values. Only fetch on click via `getSpanDetail`.
4. **Memoize `flattenTree`.** Recompute only when `traceTree` or `collapsed` changes.
5. **Debounce search.** 200ms.

---

## Error Handling

- **Python not found on startup:** Full-screen message: "tex-parse not found. Install Python 3.10+ and run: pip install tex-parse." Show "Check again" button.
- **Python crashes mid-session:** Electron detects exit, attempts restart. If restart fails → error overlay with "Restart backend" button.
- **API errors (fetch failures):** Each bridge method wraps fetch in try/catch. Components show inline error with "Retry" button.
- **Load failures:** Error stored in state, shown in sidebar with retry.

---

## Reminders

1. Python owns the database. Electron never touches SQLite.
2. All timestamps are nanoseconds. Format: ns → µs → ms → s.
3. `/traces/{id}/tree` is the fast path — no args. Use for waterfall rendering.
4. `/traces/{id}/spans/{sid}` is the detail path — fetched on click only.
5. `SpanDetailResponse` includes `parent` and `children_summary` — no extra calls needed for breadcrumb or children list.
6. Mock bridge first. Entire UI works in browser before Electron integration.
7. Flat array + react-window. Never recursive components for waterfall.
8. Status colors (green/red/amber) on every row — the visual anchor.
9. No sessions. One database, traces accumulate. "Clear all" resets.
10. `openapi.json` in the repo root is the API truth. If this doc and openapi.json disagree, openapi.json wins.
11. Keep the trace explorer as a self-contained `<TraceExplorer />`. Future phases will add an activity bar for scenarios, code replay, etc.

---

## Execution Tasks

Give these to Claude Code one at a time, in order. Use `/clear` between tasks.

### TASK 1: Scaffold + Types + Shared Components

```
Read this CLAUDE.md file completely and the openapi.json file. Then:

1. Initialize an electron-vite project with React + TypeScript in this directory
2. Install dependencies: react-window, @types/react-window
3. Create /src/types/index.ts with all TypeScript interfaces from the "TypeScript Interfaces" section of CLAUDE.md
4. Create /src/global.css with all CSS variables (both light and dark theme) from the "Design Specification" section
5. Create /src/utils/format.ts with formatDuration, shortClassName, shortTraceId, formatSignature — include unit tests
6. Create /src/utils/flatten.ts with flattenTree, countErrors, findPathToSpan — include unit tests
7. Create /src/components/shared/StatusBadge.tsx — colored status badge component
8. Create /src/components/shared/DurationBar.tsx — proportional duration bar component
9. Create /src/components/shared/JsonTreeViewer.tsx — collapsible JSON tree renderer
10. Create /src/components/shared/ResizablePanel.tsx — draggable panel divider

Verify everything compiles with no errors.
```

### TASK 2: Bridge + App Shell

```
Read CLAUDE.md for the Bridge interface and mock data requirements. Then:

1. Create /src/bridge/types.ts with the Bridge interface
2. Create /src/bridge/bridge.mock.ts with ALL the mock data described in the "Mock Data Requirements" section. Be thorough — all 6 trace summaries, all trace trees, all span details with realistic args/returns/exceptions. The loadFile mock should delay 1 second.
3. Create /src/bridge/bridge.electron.ts (the real fetch implementation from CLAUDE.md)
4. Create /src/bridge/index.ts that auto-selects mock vs electron
5. Create /src/context/AppContext.tsx with the state reducer and all actions from the "App State" section
6. Create /src/components/App.tsx with the three-panel CSS grid layout, the context provider, and useEffect hooks for data fetching (when selectedTraceId changes → fetch tree, when selectedSpanId changes → fetch detail)

Run npm run dev. The app should show an empty three-panel layout that compiles with no errors.
```

### TASK 3: Sidebar + Trace List

```
1. Create /src/components/Sidebar/UploadZone.tsx — upload button that calls bridge.openFileDialog() then bridge.loadFile(), shows loading/complete/error states, shows file info after load, has "Clear all" button
2. Create /src/components/Sidebar/Sidebar.tsx — container for UploadZone
3. Create /src/components/TraceList/TraceFilters.tsx — text search input (debounced 200ms) + status toggle buttons (ALL/OK/ERROR/INCOMPLETE)
4. Create /src/components/TraceList/TraceRow.tsx — single trace row with: status badge, ShortClass.method() mono, thread name, span count, duration with bar, short trace ID
5. Create /src/components/TraceList/TraceList.tsx — virtualized list using react-window FixedSizeList, sortable columns, filtered by TraceFilters

Wire everything into App.tsx. After clicking "Open log file" in mock mode, the trace list should populate with 6 traces. Clicking a trace should set selectedTraceId (the waterfall doesn't exist yet, but the state should update).
```

### TASK 4: Waterfall Tree

```
1. Create /src/components/Waterfall/WaterfallHeader.tsx — "← Traces" back button, trace summary (class.method + status badge + duration + span count), view mode toggle buttons (Tree/Waterfall/Flat)
2. Create /src/components/Waterfall/SpanRow.tsx — 28px height row with: collapse toggle (▶/▼), status dot (6px colored circle), method signature indented by depth×20px, duration bar, duration text, percentage badge (if ≥5%, amber if >50%)
3. Create /src/components/Waterfall/WaterfallView.tsx — THE CORE COMPONENT:
   - Takes traceTree from context
   - Flattens to array using flattenTree (memoized)
   - Manages collapsed Set<string> state
   - Renders with react-window FixedSizeList (row height 28)
   - Click row → select span
   - Click toggle → collapse/expand
   - Keyboard: ↑↓ move selection, ←→ collapse/expand, Enter select, Escape deselect

Wire into App.tsx. Main area should now switch between TraceList (no trace selected) and WaterfallView (trace selected). Test: click a trace in the list → see its waterfall → click "← Traces" → back to list.
```

### TASK 5: Span Detail Panel

```
1. Create /src/components/SpanDetail/SpanHeader.tsx — short class + method (14px mono bold), full FQCN (11px dimmed), metadata line (span id, depth, thread, duration), status badge, truncation warning if truncated===true, close button (×)
2. Create /src/components/SpanDetail/Breadcrumb.tsx — clickable call path built from findPathToSpan(traceTree.root, selectedSpanId). Each crumb clickable → selects that span.
3. Create /src/components/SpanDetail/ArgsTab.tsx — for each param: name (accent color) + type (dimmed) + value (JsonTreeViewer for JSON, colored literal for primitives). "No arguments" if empty.
4. Create /src/components/SpanDetail/ReturnTab.tsx — JsonTreeViewer for JSON return values, "void" dimmed, null states for INCOMPLETE/ERROR.
5. Create /src/components/SpanDetail/ExceptionTab.tsx — red-tinted box with exception type + message, scrollable stack trace with highlighted lines matching traced class names.
6. Create /src/components/SpanDetail/ChildrenList.tsx — built from spanDetail.children_summary. Each row: status dot, ShortClass.method(), duration, status. Clickable → selects child span.
7. Create /src/components/SpanDetail/SpanDetail.tsx — container with loading spinner, SpanHeader, Breadcrumb, tab bar (Arguments/Return/Exception), active tab content, ChildrenList below tabs.

Wire into App.tsx as the third panel. Test the full flow: click trace → see waterfall → click span → see detail with args, return, breadcrumb, children. Click a child → detail updates. Click breadcrumb → navigates.
```

### TASK 6: Polish

```
1. Make all three panels resizable with ResizablePanel drag handles
2. Add dark theme toggle (button in sidebar or header, toggles data-theme on html element)
3. Add loading states: spinner while fetching trace tree, spinner while fetching span detail
4. Add error states: inline error with retry button on fetch failures
5. Add keyboard shortcuts: Escape (layered deselect), ↑↓ (navigate), ←→ (collapse/expand), Enter (open), Cmd/Ctrl+O (open file), Cmd/Ctrl+[ (back to traces)
6. Test with mock data at all scales: verify all 6 mock traces render correctly, all span details show args/return/exceptions, truncation warning shows, breadcrumb navigates, children list works

Run npm run dev and do a complete walkthrough of every feature.
```

### TASK 7: Electron Integration

```
1. Create /electron/main/pythonServer.ts — spawn Python, health poll, kill, restart (code is in CLAUDE.md)
2. Create /electron/main/ipc.ts — ipcMain handlers for get-api-port and open-file-dialog
3. Create /electron/main/main.ts — window creation, Python startup, IPC registration (code is in CLAUDE.md)
4. Create /electron/preload/preload.ts — contextBridge (code is in CLAUDE.md)
5. Verify bridge.electron.ts works with real API (start Python manually to test: python -m tex_parse.api --port 9120 --db ./test.db)
6. Add Python availability check on startup — if tex-parse not found, show setup screen with install instructions
7. Configure electron-builder for packaging
8. Update README.md with: prerequisites (Python 3.10+, tex-parse), install instructions, dev commands, architecture overview

Test: npm run dev should start Electron, spawn Python, and the full app should work with real log files.
```
