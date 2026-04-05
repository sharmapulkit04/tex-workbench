#!/usr/bin/env bash
#
# Create .venv/ and install a tex-parse wheel into it.
#
# Usage:
#   ./scripts/backend-install.sh                     # installs vendor/*.whl
#   ./scripts/backend-install.sh path/to/foo.whl     # installs specific wheel
#

set -euo pipefail

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m'

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

cd "$PROJECT_ROOT"

log()  { echo -e "${CYAN}[backend]${NC} $*"; }
ok()   { echo -e "${GREEN}  ✓${NC} $*"; }
warn() { echo -e "${YELLOW}  ⚠${NC} $*"; }
fail() { echo -e "${RED}  ✗ $*${NC}" >&2; exit 1; }

# ── Find system Python (only needed to create the venv) ─────────────

SYSTEM_PYTHON=""
for cmd in python3 python; do
    if command -v "$cmd" &>/dev/null; then
        SYSTEM_PYTHON="$cmd"
        break
    fi
done
[[ -z "$SYSTEM_PYTHON" ]] && fail "Python not found. Install Python 3.10+: brew install python"

# ── Create .venv/ if it doesn't exist ────────────────────────────────

VENV_DIR="$PROJECT_ROOT/.venv"
VENV_PYTHON="$VENV_DIR/bin/python3"
VENV_PIP="$VENV_DIR/bin/pip"

if [[ ! -d "$VENV_DIR" ]]; then
    log "Creating virtual environment..."
    "$SYSTEM_PYTHON" -m venv "$VENV_DIR"
    ok "Created .venv/"
else
    ok ".venv/ already exists"
fi

# ── Determine wheel path ────────────────────────────────────────────

WHEEL=""
if [[ $# -ge 1 ]]; then
    WHEEL="$1"
    [[ ! -f "$WHEEL" ]] && fail "Wheel not found: $WHEEL"
else
    # Find newest .whl in vendor/
    WHEEL=$(ls -t "$PROJECT_ROOT"/vendor/*.whl 2>/dev/null | head -1)
    [[ -z "$WHEEL" ]] && fail "No wheel specified and none found in vendor/. Run: npm run backend:update -- ../tex-parse"
fi

ok "Using wheel: $(basename "$WHEEL")"

# ── Install wheel into .venv ────────────────────────────────────────

log "Installing wheel into .venv/..."
"$VENV_PIP" install --force-reinstall "$WHEEL" 2>&1 | tail -3
ok "Wheel installed"

# ── Install runtime dependencies (wheel doesn't declare them) ───────

log "Installing runtime dependencies..."
"$VENV_PIP" install fastapi uvicorn pydantic 2>&1 | tail -3
ok "Runtime dependencies installed"

# ── Install pyinstaller (needed for release builds) ─────────────────

log "Ensuring pyinstaller is available..."
"$VENV_PIP" install pyinstaller 2>&1 | tail -2
ok "pyinstaller available"

# ── Verify ──────────────────────────────────────────────────────────

log "Verifying installation..."
if "$VENV_PYTHON" -c "import tex_parse" 2>/dev/null; then
    ok "tex_parse imports successfully"
else
    fail "tex_parse failed to import. The wheel may be corrupt."
fi

if "$VENV_PYTHON" -c "from tex_parse.app_api.server import main" 2>/dev/null; then
    ok "tex_parse.app_api server loads successfully"
else
    fail "tex_parse.app_api failed to load. Check that fastapi/uvicorn are installed."
fi

TEX_PARSE_VERSION=$("$VENV_PYTHON" -c "import tex_parse; print(getattr(tex_parse, '__version__', 'unknown'))" 2>/dev/null)

echo ""
echo -e "${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${GREEN}  Backend installed successfully!${NC}"
echo -e "${GREEN}  Wheel:   $(basename "$WHEEL")${NC}"
echo -e "${GREEN}  Version: $TEX_PARSE_VERSION${NC}"
echo -e "${GREEN}  Python:  $VENV_PYTHON${NC}"
echo -e "${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
