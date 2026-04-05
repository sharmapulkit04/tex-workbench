#!/usr/bin/env bash
#
# One-shot build script for TEX Workbench.
#
# Produces a standalone macOS .dmg that bundles the Python backend —
# end users don't need Python, Node.js, or anything else installed.
#
# Usage:
#   ./scripts/build-release.sh          # full build → release/*.dmg
#   ./scripts/build-release.sh --dir    # unpacked .app (faster, for testing)
#
# Prerequisites (developer machine only):
#   - Python 3.10+   (brew install python)
#   - Node.js 18+    (brew install node)
#   - tex-parse      (pip3 install tex-parse)
#   - pyinstaller    (pip3 install pyinstaller)
#

set -euo pipefail

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

cd "$PROJECT_ROOT"

# ── Helpers ──────────────────────────────────────────────────────────

log()   { echo -e "${CYAN}[build]${NC} $*"; }
ok()    { echo -e "${GREEN}  ✓${NC} $*"; }
warn()  { echo -e "${YELLOW}  ⚠${NC} $*"; }
fail()  { echo -e "${RED}  ✗ $*${NC}" >&2; exit 1; }

check_command() {
    if command -v "$1" &>/dev/null; then
        ok "$1 found: $(command -v "$1")"
        return 0
    else
        return 1
    fi
}

# ── Step 0: Check prerequisites ─────────────────────────────────────

log "Checking prerequisites..."

# Python — use project .venv/
VENV_PYTHON="$PROJECT_ROOT/.venv/bin/python3"
if [[ ! -x "$VENV_PYTHON" ]]; then
    fail "Python venv not found. Run: npm run backend:install"
fi
PYTHON="$VENV_PYTHON"
PY_VERSION=$($PYTHON --version 2>&1 | grep -oE '[0-9]+\.[0-9]+')
ok "Python $PY_VERSION (from .venv/)"

# Node.js
if ! check_command node; then
    fail "Node.js not found. Install Node.js 18+: brew install node"
fi
NODE_MAJOR=$(node --version | grep -oE '[0-9]+' | head -1)
if [[ "$NODE_MAJOR" -lt 18 ]]; then
    fail "Node.js $(node --version) found but 18+ is required"
fi
ok "Node.js $(node --version)"

# npm
if ! check_command npm; then
    fail "npm not found"
fi

# tex-parse Python package (should already be in .venv via backend:install)
if $PYTHON -c "import tex_parse" 2>/dev/null; then
    ok "tex-parse package found"
else
    fail "tex-parse not installed in .venv. Run: npm run backend:install"
fi

# PyInstaller (should already be in .venv via backend:install)
if $PYTHON -c "import PyInstaller" 2>/dev/null; then
    ok "PyInstaller found"
else
    fail "PyInstaller not installed in .venv. Run: npm run backend:install"
fi

echo ""

# ── Step 1: Build Python backend with PyInstaller ────────────────────

log "Building Python backend with PyInstaller..."

cd "$PROJECT_ROOT/pyinstaller"

# Clean previous build
rm -rf build dist

$PYTHON -m PyInstaller tex-parse-api.spec --noconfirm 2>&1 | tail -5

BINARY="$PROJECT_ROOT/pyinstaller/dist/tex-parse-api/tex-parse-api"
if [[ -f "$BINARY" ]]; then
    ok "Binary built: $BINARY"
    ok "Size: $(du -sh "$BINARY" | cut -f1)"
else
    fail "PyInstaller build failed — binary not found at $BINARY"
fi

# Quick sanity check: the binary should print help or version without crashing
if "$BINARY" --help &>/dev/null || "$BINARY" --version &>/dev/null; then
    ok "Binary runs successfully"
else
    warn "Binary built but --help/--version check inconclusive (may be fine)"
fi

cd "$PROJECT_ROOT"
echo ""

# ── Step 2: Install npm dependencies ────────────────────────────────

log "Installing npm dependencies..."

npm install --prefer-offline 2>&1 | tail -3
ok "npm dependencies installed"
echo ""

# ── Step 3: Build Electron app ──────────────────────────────────────

log "Building Electron app with electron-vite..."

npx electron-vite build 2>&1
ok "Electron app built"
echo ""

# ── Step 4: Package with electron-builder ───────────────────────────

BUILD_MODE="--mac"
if [[ "${1:-}" == "--dir" ]]; then
    BUILD_MODE="--mac --dir"
    log "Packaging as unpacked .app (--dir mode)..."
else
    log "Packaging as .dmg..."
fi

npx electron-builder $BUILD_MODE --config electron-builder.yml 2>&1 | tail -10

echo ""

# ── Done ─────────────────────────────────────────────────────────────

if [[ "${1:-}" == "--dir" ]]; then
    APP_PATH=$(find "$PROJECT_ROOT/release" -name "*.app" -maxdepth 2 | head -1)
    if [[ -n "$APP_PATH" ]]; then
        echo -e "${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
        echo -e "${GREEN}  Build complete!${NC}"
        echo -e "${GREEN}  App: $APP_PATH${NC}"
        echo -e "${GREEN}  Run: open \"$APP_PATH\"${NC}"
        echo -e "${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    fi
else
    DMG_PATH=$(find "$PROJECT_ROOT/release" -name "*.dmg" -maxdepth 1 | head -1)
    if [[ -n "$DMG_PATH" ]]; then
        echo -e "${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
        echo -e "${GREEN}  Build complete!${NC}"
        echo -e "${GREEN}  DMG: $DMG_PATH${NC}"
        echo -e "${GREEN}  Size: $(du -sh "$DMG_PATH" | cut -f1)${NC}"
        echo -e "${GREEN}  Install: open \"$DMG_PATH\"${NC}"
        echo -e "${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    else
        warn "Build completed but .dmg not found in release/"
    fi
fi
