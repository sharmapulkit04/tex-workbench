# Problem Statement: One-Click Local Dev & Build Pipeline for TEX Workbench

## Context

TEX Workbench is a **two-repo system** that ships as a single desktop application:

| Repo | Language | Role | Distribution |
|------|----------|------|--------------|
| **tex-parse** | Python (FastAPI) | Backend — parses Java log files, stores traces in SQLite, serves REST API | Separate repo, `pip install tex-parse` |
| **tex-workbench** | TypeScript (Electron + React) | Frontend — desktop shell that spawns the Python backend and renders a trace viewer UI | This repo |

In production, both are bundled into a single macOS `.app` — Electron spawns a PyInstaller-built binary of tex-parse, and the React UI talks to it over `http://127.0.0.1:<port>`. The user downloads one DMG and never thinks about Python.

**The API contract** between them is defined in `backend-openapi.json` (OpenAPI 3.1 spec) in the frontend repo.

---

## Problem 1: Local Dev Requires Too Many Manual Steps

### What the developer does today

When developing across both repos — especially after making backend changes — the workflow looks like this:

```
1. Make changes in tex-parse repo
2. pip install -e . (or pip install .)      ← manual, easy to forget
3. cd tex-workbench
4. Start Python backend manually:
     python3 -m tex_parse.api --port 9120 --db ./test.db
   OR rely on `npm run dev` to spawn it (but then you can't see backend logs easily)
5. Start frontend:
     npm run dev          (Electron mode — heavy, slow iteration)
     npm run dev:web      (browser mode — fast, but uses MOCK data, can't test backend)
6. Manually test in the UI
7. If backend changes broke something, go back to step 1
```

### What's wrong with this

1. **No single command to start both.** The developer juggles terminals, remembers port numbers, and manually sequences startup.

2. **`npm run dev:web` is fast but useless for backend testing.** It uses hardcoded mock data (`bridge.mock.ts`), so backend changes are invisible. The only way to test real backend changes is `npm run dev` (Electron mode), which is heavier and slower to iterate.

3. **No way to run the React UI in a browser against the real backend.** The bridge auto-selects mock vs Electron based on whether `window.electronAPI` exists. In a browser, it always uses mocks. There's no "browser + real API" mode.

4. **Backend reinstallation is manual.** After changing tex-parse source, the developer must remember to `pip install` it again. There's no file watcher, no auto-reload for the Python side.

5. **`backend-openapi.json` can silently drift.** There's no automated check that the OpenAPI spec in the frontend repo matches what the backend actually serves. A field rename in Python won't cause a TypeScript compile error — it'll just silently return `undefined` at runtime.

6. **No integration tests.** The frontend has unit tests (22 passing, `vitest`). The backend presumably has its own tests. But there's nothing testing the actual HTTP boundary — "does the frontend correctly call the backend and render the result?"

7. **No CI/CD pipeline.** No GitHub Actions, no automated checks on PR. A breaking API change can merge into either repo without anyone knowing until manual testing.

### What we want: `npm run dev:fullstack`

A single command that starts both the Python backend and the React frontend (in browser, not Electron) with hot-reload on both sides:

```bash
npm run dev:fullstack
# Starts Python backend on a port (with auto-reload on .py changes)
# Starts Vite dev server for React
# React bridge talks to real Python API, not mocks
# One Ctrl+C kills everything
```

This requires solving the **bridge auto-selection problem** — the browser needs a way to use `bridge.electron.ts`'s fetch logic without Electron's `window.electronAPI`.

---

## Current Architecture

### Runtime architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    TEX Workbench                            │
│                                                             │
│  Electron Main Process                                      │
│  ┌────────────────────────┐                                 │
│  │ pythonServer.ts        │                                 │
│  │  • findFreePort()      │──── spawns ──────┐              │
│  │  • spawn(python3, ...) │                  │              │
│  │  • poll /health        │                  ▼              │
│  │  • kill on quit        │   ┌──────────────────────┐      │
│  └────────────────────────┘   │ Python Backend       │      │
│                               │ (tex-parse FastAPI)  │      │
│  React Renderer               │                      │      │
│  ┌────────────────────────┐   │ GET  /health         │      │
│  │ bridge.electron.ts     │──>│ POST /traces/load    │      │
│  │  fetch(127.0.0.1:port) │   │ GET  /traces         │      │
│  │                        │<──│ GET  /traces/{id}/tree│     │
│  │ bridge.mock.ts         │   │ GET  /traces/.../spans│     │
│  │  (dev:web only)        │   │ DELETE /traces       │      │
│  └────────────────────────┘   │ GET/POST/DELETE       │     │
│                               │   /config/domain-keys │     │
│                               └──────────────────────┘      │
└─────────────────────────────────────────────────────────────┘
```

### Bridge abstraction (src/bridge/index.ts)

The bridge is the **only interface** between the React UI and the backend. It auto-selects the implementation at module load time:

```typescript
export const bridge: Bridge =
  typeof window !== 'undefined' && (window as any).electronAPI
    ? electronBridge    // Electron: real HTTP to Python
    : mockBridge;       // Browser: hardcoded mock data
```

This means **browser = always mock, Electron = always real**. There's no third option.

### Bridge interface (src/bridge/types.ts)

```typescript
interface Bridge {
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

### Dev modes (npm scripts)

| Command | What it does | Backend | Speed |
|---------|-------------|---------|-------|
| `npm run dev` | `electron-vite dev` — full Electron + Python | Real (spawned by Electron) | Slow (Electron overhead) |
| `npm run dev:web` | `vite --config vite.web.config.ts` — browser only | Mock data | Fast (no Electron) |
| **Missing** | Browser + real Python backend | **Not possible today** | Would be the sweet spot |

### Backend API endpoints (from backend-openapi.json)

```
GET    /health
POST   /traces/load                        { file_path, trace_filter? }
GET    /traces                             ?tag=key1&tag=key2
GET    /traces/{trace_id}
GET    /traces/{trace_id}/tree
GET    /traces/{trace_id}/spans/{span_id}
DELETE /traces
GET    /config/domain-keys
POST   /config/domain-keys                 { key_name, aliases? }
DELETE /config/domain-keys/{key_name}
POST   /config/domain-keys/re-extract
```

### TypeScript types derived from API (src/types/index.ts)

```typescript
TraceSummary      { trace_id, root_class, root_method, thread_name, status, span_count, duration_nanos, tags? }
TraceTree         { trace_id, status, duration_nanos, root: TreeNode }
TreeNode          { span_id, class_name, method_name, status, duration_nanos, children[] }
SpanDetailResponse { trace_id, span_id, parent_span_id, class_name, method_name, param_types[], param_names[], args[], return_value, status, exception_*, depth, thread_name, entered_at, exited_at, duration_nanos, truncated, raw_enter, raw_exit, parent: SpanRef, children_summary: SpanRef[] }
DomainKeyRequest  { key_name, aliases? }
DomainKeyResponse { key_name, aliases }
ReExtractResponse { traces_processed, keys_found: Record<string, number> }
```

### Test infrastructure

- Frontend: `vitest` with `jsdom`, 22 unit tests in `src/utils/*.test.ts`
- Backend: unknown (separate repo)
- Integration: **none**

---

## Current Build & Release Pipeline (How It Works Today)

The application is distributed as a standalone macOS `.dmg`. End users don't need Python, Node.js, or anything else. Here's exactly how that works.

### High-level flow

```
npm run release
  └── scripts/build-release.sh
        ├── Step 0: Check prerequisites (python3, node, tex-parse, pyinstaller)
        ├── Step 1: PyInstaller → pyinstaller/dist/tex-parse-api/tex-parse-api
        ├── Step 2: npm install
        ├── Step 3: electron-vite build → out/
        └── Step 4: electron-builder --mac → release/*.dmg
```

### Step-by-step breakdown

#### Step 0: Prerequisites check (`build-release.sh`)

The script verifies the dev machine has:
- **Python 3.10+** (tries `python3`, then `python`)
- **Node.js 18+**
- **tex-parse** Python package (`pip install tex-parse`) — auto-installs if missing
- **PyInstaller** (`pip install pyinstaller`) — auto-installs if missing

#### Step 1: PyInstaller bundles the Python backend

**File: `pyinstaller/tex-parse-api.spec`**

PyInstaller bundles the entire `tex_parse` package + all its Python dependencies (FastAPI, uvicorn, starlette, pydantic, sqlite3) into a self-contained directory:

```
pyinstaller/dist/tex-parse-api/
  ├── tex-parse-api              ← standalone executable (the entry point)
  ├── libpython3.x.dylib         ← Python runtime
  ├── lib-dynload/               ← Python C extensions
  ├── tex_parse/                  ← bundled tex_parse package
  ├── uvicorn/                    ← bundled uvicorn
  ├── ... (all Python deps)
  └── _internal/                  ← PyInstaller internals
```

Key spec details:
- **Mode: "onedir"** — produces a directory of files, not a single monolithic binary. This is faster to build and more reliable than "onefile".
- **Entry point: `pyinstaller/run_api.py`** — a shim that tries 3 strategies to launch the API server (direct import, `runpy.run_module`, direct uvicorn). This makes it resilient to changes in how `tex_parse` exposes its entry point.
- **Hidden imports** are explicitly listed because PyInstaller's static analysis misses dynamic imports from uvicorn, FastAPI, etc.
- **Data files** include the entire `tex_parse` package directory so any templates/data files are preserved.

```python
# pyinstaller/run_api.py (simplified)
def run():
    # Strategy 1: tex_parse.api.main()
    # Strategy 2: runpy.run_module("tex_parse.api")
    # Strategy 3: direct uvicorn.run(app, host="127.0.0.1", port=args.port)
```

#### Step 2: npm install

Standard `npm install --prefer-offline` to ensure all Node.js dependencies are available.

#### Step 3: electron-vite builds the Electron app

`electron-vite build` compiles:
- **Main process** (`electron/main/*.ts`) → `out/main/index.js`
- **Preload script** (`electron/preload/*.ts`) → `out/preload/index.js`
- **Renderer** (React app, `src/**/*.tsx`) → `out/renderer/`

#### Step 4: electron-builder packages everything into `.dmg`

**File: `electron-builder.yml`**

electron-builder takes the compiled Electron app (`out/`) and the PyInstaller output (`pyinstaller/dist/tex-parse-api/`) and bundles them into a macOS `.app`:

```yaml
extraResources:
  - from: pyinstaller/dist/tex-parse-api
    to: tex-parse-api
    filter:
      - "**/*"
```

This copies the entire PyInstaller directory into:
```
TEX Workbench.app/
  Contents/
    MacOS/
      TEX Workbench              ← Electron executable
    Resources/
      out/                       ← compiled Electron + React
      tex-parse-api/             ← PyInstaller bundle (the Python backend)
        tex-parse-api            ← standalone Python binary
        libpython3.x.dylib
        ... (all Python deps)
```

**Additional config:**
- `build/entitlements.mac.plist` — macOS entitlements that allow the `.app` to spawn the unsigned PyInstaller binary (allows unsigned executable memory, disables library validation, allows JIT, network client, file access)
- `scripts/fix-permissions.js` — `afterPack` hook that recursively `chmod +x` all binary files (`.so`, `.dylib`, extensionless) inside the bundled `tex-parse-api/` directory, because electron-builder can strip execute permissions during packaging
- Target: `arm64` (Apple Silicon). Not universal because PyInstaller only builds for the host architecture.

### How the app finds its backend at runtime

**File: `electron/main/pythonServer.ts`**

The key branching logic:

```typescript
function getPythonCommand(port: number, dbPath: string): PythonCommand {
  if (is.dev) {
    // Development: use system Python
    const python = findSystemPython(); // tries python3, then python
    return {
      command: python,
      args: ['-m', 'tex_parse.api', '--port', String(port), '--db', dbPath],
    };
  }

  // Production: use the bundled PyInstaller binary
  const bundledBinaryDir = path.join(process.resourcesPath, 'tex-parse-api');
  const bundledBinary = path.join(bundledBinaryDir, 'tex-parse-api');
  return {
    command: bundledBinary,
    args: ['--port', String(port), '--db', dbPath],
    cwd: bundledBinaryDir,  // PyInstaller needs cwd set to find its libraries
  };
}
```

**Startup sequence:**
1. `main.ts` creates `~/.tex-workbench/` directory if needed
2. Calls `startPythonServer(dbPath)`
3. `findFreePort()` — binds to port 0 to get an OS-assigned free port
4. `getPythonCommand()` — returns the right command for dev or prod
5. `spawn()` the Python process with stdout/stderr piping
6. `waitForReady()` — polls `GET /health` every 300ms for up to 30 seconds
7. On success, stores the port number for the renderer to query via IPC
8. On failure, captures stderr output and stores it as `startupError` for the UI

### npm scripts summary

```
dev              →  electron-vite dev (full Electron + Python, for development)
dev:web          →  vite (browser only, mock data, for pure UI work)
build            →  electron-vite build (compile only)
build:python     →  cd pyinstaller && pyinstaller tex-parse-api.spec
pack             →  build:python + build:electron + electron-builder (quick package)
pack:dir         →  same but unpacked .app (faster, for testing)
release          →  scripts/build-release.sh (full pipeline with checks → .dmg)
release:dir      →  scripts/build-release.sh --dir (→ .app for testing)
test             →  vitest run (22 unit tests)
```

---

## Desired Outcomes

### 1. One-command full-stack dev mode (primary goal)

```bash
npm run dev:fullstack
# Starts Python backend on a free port (with uvicorn --reload for .py changes)
# Starts Vite dev server for React
# React bridge talks to real Python API, not mocks
# Backend logs visible in the same terminal (color-coded)
# One Ctrl+C kills everything
```

**What needs to change:**
- A new bridge mode: `bridge.http.ts` or similar — same fetch logic as `bridge.electron.ts` but with a hardcoded/env-configured base URL instead of asking Electron for the port
- Bridge selection logic updated: check for `VITE_API_URL` env var or similar → use HTTP bridge, else fall back to current Electron/mock logic
- Vite proxy config or CORS handling so the browser can reach `127.0.0.1:<port>`
- An orchestration script that starts Python (with `--reload`) and Vite concurrently, passes the port to Vite as an env var, and forwards signals
- `openFileDialog()` needs a browser fallback (e.g. `<input type="file">` or prompt for path)

### 2. API contract validation

Automated check that `backend-openapi.json` matches what the Python backend actually serves:
- A test/script that starts the backend, fetches its `/openapi.json`, and diffs against the committed spec
- Fails in CI if they diverge
- Optionally: regenerate frontend TypeScript types from the OpenAPI spec

### 3. Integration test suite

Tests that exercise the real HTTP boundary:
- Start Python backend with a temp database
- Call each endpoint with realistic data
- Verify response shapes match TypeScript types
- Run via `npm run test:integration`

### 4. CI/CD pipeline

On every push/PR:
- Lint + type-check
- Run unit tests
- Start backend, run integration tests
- Build the Electron app (verify it compiles)
- On tagged release: build and publish the `.dmg`

### 5. Cross-repo change detection

When the backend OpenAPI spec changes, the frontend should know before runtime:
- Backend CI publishes its OpenAPI spec as an artifact; frontend CI fetches and compares
- Pre-commit hook or CI step that validates types against spec
- Shared OpenAPI spec in a package or submodule

---

## Problem 2: Build Pipeline Has Room for Improvement

The current pipeline works, but has known limitations. Here's what could be better.

### Current pain points

1. **Architecture-locked builds.** The PyInstaller step builds only for the host architecture (`arm64`). There's no cross-compilation — building an Intel DMG requires an Intel Mac (or Rosetta, untested). If we ever need to distribute to Intel users, we'd need a separate build machine or CI runner.

2. **No code signing or notarization.** The `.dmg` is unsigned. macOS Gatekeeper blocks it by default — users must right-click → Open to bypass. For broader distribution, we'd need an Apple Developer certificate ($99/year) and a notarization step integrated into the pipeline.

3. **PyInstaller output is large.** The `tex-parse-api/` directory is ~50-100MB because it bundles the entire Python runtime + all dependencies. The final `.dmg` is correspondingly large. Options to reduce size:
   - `--exclude-module` to strip unused stdlib modules (tkinter, test, etc.)
   - UPX compression (currently disabled: `upx=False`)
   - "onefile" mode (trades startup time for smaller disk footprint)

4. **PyInstaller hidden imports are fragile.** The `tex-parse-api.spec` manually lists hidden imports for uvicorn, FastAPI, starlette, pydantic. If tex-parse adds a new dependency (e.g. `httpx`, `aiofiles`), the build will succeed but the binary will crash at runtime with an import error. There's no automated way to detect missing hidden imports short of running the binary.

5. **No build caching.** Every `npm run release` rebuilds PyInstaller from scratch (~30-60 seconds). electron-vite also rebuilds fully. Neither step is incremental. For CI, this means every pipeline run pays the full cost.

6. **`run_api.py` shim is a workaround.** The entry point tries 3 strategies to find the tex-parse API because we don't control how tex-parse exposes its entry point. If tex-parse published a stable CLI entry point (`tex-parse-api` as a console_scripts entry), the shim could be eliminated.

7. **No smoke test after packaging.** The build script checks that the PyInstaller binary exists and runs `--help`, but doesn't verify the `.app` actually launches, spawns the backend, and responds on `/health`. A post-build smoke test would catch packaging regressions.

8. **Single-platform only.** The entire pipeline is macOS-only. If Linux or Windows support is ever needed, the build scripts, entitlements, electron-builder config, and Python command detection would all need platform-specific variants.

### Potential improvements

#### Short-term (low effort, high impact)

- **Add a post-build smoke test** to `build-release.sh`: launch the `.app`, wait for `/health`, kill it. Catches packaging errors before distribution.
- **Strip unused Python modules** from PyInstaller: add `excludes=['tkinter', 'test', 'unittest', 'distutils']` to the spec. Reduces bundle size by 10-20MB.
- **Add `--reload` support** to the dev workflow so backend changes are picked up automatically (uvicorn supports this natively).

#### Medium-term (moderate effort)

- **CI/CD pipeline** (GitHub Actions): automate lint → test → build → package on every PR. Cache `node_modules` and PyInstaller build artifacts between runs.
- **Notarization step**: after building the `.dmg`, submit to Apple's notarization service. Requires storing the Developer ID certificate as a CI secret.
- **Auto-detect hidden imports**: run the PyInstaller binary in CI against a test log file and verify all endpoints respond. Catches missing imports before release.

#### Long-term (significant effort)

- **tex-parse publishes a standalone binary** (via PyInstaller or Nuitka) as a GitHub release artifact. The frontend build downloads the pre-built binary instead of running PyInstaller locally. This decouples the builds and eliminates the need for Python on the dev machine.
- **Cross-architecture builds** via CI: run the macOS build on both `macos-13` (Intel) and `macos-14` (ARM) GitHub Actions runners, producing separate DMGs or a universal binary.
- **Auto-update mechanism**: integrate `electron-updater` so the app can check for and install new versions without manual DMG downloads.

---

## Constraints

- **macOS-only** desktop app (Electron + PyInstaller). Linux/Windows are not targets right now.
- **Python backend is a separate pip package** (`tex-parse`). The developer may or may not have both repos checked out locally.
- **The frontend works standalone** with mock data (`npm run dev:web`). This must remain functional — it's the fastest iteration loop for pure UI work.
- **Electron is required for production** but should NOT be required for development iteration. Browser-based dev against the real backend is the sweet spot.
- **Database is SQLite** at `~/.tex-workbench/traces.db`. Tests should use isolated temp databases.
- **No Docker requirement.** The developer should not need Docker for local dev (though Docker could be used in CI).
- **The PyInstaller bundling step is slow** (~30-60 seconds). It should only run for release builds, never during dev iteration.

---

## Repo & File Locations

```
Frontend repo:    /Users/pulkit/tex-workbench
Backend repo:     (separate repo — tex-parse Python package, location varies)

Key files in the current pipeline:
  package.json                           ← npm scripts (dev, build, release, etc.)
  electron-builder.yml                   ← electron-builder config, extraResources
  build/entitlements.mac.plist           ← macOS entitlements for spawning PyInstaller binary
  scripts/build-release.sh              ← one-shot build script (prerequisites → dmg)
  scripts/fix-permissions.js            ← afterPack hook to chmod bundled binaries
  pyinstaller/run_api.py                ← PyInstaller entry point (3-strategy shim)
  pyinstaller/tex-parse-api.spec        ← PyInstaller spec (hidden imports, data files)
  electron/main/pythonServer.ts         ← spawn Python (dev: system, prod: bundled)
  electron/main/main.ts                 ← app lifecycle, window creation
  electron/main/ipc.ts                  ← IPC handlers (port, file dialog, startup error)
  electron/preload/preload.ts           ← contextBridge (exposes electronAPI to renderer)
  src/bridge/index.ts                   ← bridge selection (Electron vs mock)
  src/bridge/bridge.electron.ts         ← real fetch() to Python API
  src/bridge/bridge.mock.ts             ← hardcoded mock data for dev:web

Files that would be added/changed for dev:fullstack:
  src/bridge/bridge.http.ts             ← (new) browser-compatible fetch bridge
  src/bridge/index.ts                   ← updated selection logic
  vite.web.config.ts                    ← proxy config for dev:fullstack
  scripts/dev-fullstack.sh (or .ts)     ← (new) orchestration script
  package.json                          ← new scripts

Files for CI/CD:
  .github/workflows/*.yml               ← (new) CI/CD pipelines
  tests/integration/*.ts                ← (new) integration tests
```

---

## Success Criteria

1. **`npm run dev:fullstack`** — one command, one terminal, full stack running with hot reload on both sides. Backend changes (after pip install) are immediately testable in the browser.
2. **`npm run test:integration`** — starts a Python backend, runs HTTP-level tests, tears down. Passes in CI.
3. **CI pipeline** — on every PR, runs lint + types + unit tests + integration tests. On tagged release, builds DMG.
4. **Contract drift is caught automatically** — if the backend changes an endpoint, the frontend CI fails before anyone manually discovers it.
5. **Existing workflows are preserved** — `npm run dev:web` (mock mode), `npm run dev` (Electron mode), `npm run release` (DMG build) all continue to work unchanged.
6. **Build pipeline is documented** — any developer can understand the full flow from source to `.dmg` by reading this document.
