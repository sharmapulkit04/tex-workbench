#!/usr/bin/env bash
#
# Build a wheel from tex-parse source and install it into .venv/.
#
# Usage:
#   ./scripts/backend-update.sh ~/code/tex-parse      # set & remember repo path
#   ./scripts/backend-update.sh                        # reuse saved path
#   ./scripts/backend-update.sh path/to/foo.whl        # skip build, just install
#
# The repo path is saved to .backend.conf so you only need to pass it once.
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

VENDOR_DIR="$PROJECT_ROOT/vendor"
CONF_FILE="$PROJECT_ROOT/.backend.conf"
mkdir -p "$VENDOR_DIR"

# ── Resolve repo path: argument > saved config > error ──────────────

if [[ $# -ge 1 ]]; then
    ARG="$1"
else
    # No argument — read saved path from .backend.conf
    if [[ -f "$CONF_FILE" ]]; then
        SAVED_PATH=$(grep -E '^TEX_PARSE_REPO=' "$CONF_FILE" | cut -d= -f2-)
        if [[ -n "$SAVED_PATH" ]]; then
            ARG="$SAVED_PATH"
            ok "Using saved path: $ARG (from .backend.conf)"
        else
            fail "No path saved in .backend.conf. Run: npm run backend:update -- /path/to/tex-parse"
        fi
    else
        fail "No tex-parse path configured. Run: npm run backend:update -- /path/to/tex-parse"
    fi
fi

# ── If argument is a .whl file, copy and install ────────────────────

if [[ "$ARG" == *.whl ]]; then
    [[ ! -f "$ARG" ]] && fail "Wheel not found: $ARG"
    log "Using pre-built wheel: $ARG"
    cp "$ARG" "$VENDOR_DIR/"
    WHEEL_NAME=$(basename "$ARG")
    exec "$SCRIPT_DIR/backend-install.sh" "$VENDOR_DIR/$WHEEL_NAME"
fi

# ── Argument is a directory — build wheel from source ───────────────

TEX_PARSE_DIR="$(cd "$ARG" 2>/dev/null && pwd)" || fail "Directory not found: $ARG"

# Validate it's a Python package
if [[ ! -f "$TEX_PARSE_DIR/pyproject.toml" ]] && [[ ! -f "$TEX_PARSE_DIR/setup.py" ]]; then
    fail "$TEX_PARSE_DIR is not a Python package (no pyproject.toml or setup.py)"
fi

ok "Source: $TEX_PARSE_DIR"

# Save path for future runs
echo "TEX_PARSE_REPO=$TEX_PARSE_DIR" > "$CONF_FILE"

# ── Find Python for building ────────────────────────────────────────

SYSTEM_PYTHON=""
for cmd in python3 python; do
    if command -v "$cmd" &>/dev/null; then
        SYSTEM_PYTHON="$cmd"
        break
    fi
done
[[ -z "$SYSTEM_PYTHON" ]] && fail "Python not found. Install Python 3.10+: brew install python"

# ── Ensure build tool is available ──────────────────────────────────

log "Ensuring build tool is available..."
"$SYSTEM_PYTHON" -m pip install --quiet build 2>&1 || fail "Failed to install build tool"
ok "build tool ready"

# ── Build wheel ─────────────────────────────────────────────────────

log "Building wheel from $TEX_PARSE_DIR..."

# Clean old wheels from vendor
rm -f "$VENDOR_DIR"/tex_parse-*.whl

"$SYSTEM_PYTHON" -m build --wheel --outdir "$VENDOR_DIR/" "$TEX_PARSE_DIR" 2>&1 | tail -5

# Find the built wheel
WHEEL=$(ls -t "$VENDOR_DIR"/tex_parse-*.whl 2>/dev/null | head -1)
# Also check for tex-parse (hyphenated) naming
[[ -z "$WHEEL" ]] && WHEEL=$(ls -t "$VENDOR_DIR"/*.whl 2>/dev/null | head -1)
[[ -z "$WHEEL" ]] && fail "Build succeeded but no .whl found in vendor/"

ok "Built: $(basename "$WHEEL")"

# ── Delegate to backend-install.sh ──────────────────────────────────

exec "$SCRIPT_DIR/backend-install.sh" "$WHEEL"
