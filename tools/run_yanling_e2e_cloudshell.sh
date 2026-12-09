#!/usr/bin/env bash
# One-command zero-pollution real-browser Yanling E2E runner for Google Cloud Shell / Linux.
# Writes ALL temporary DoL builds, donor ModLoader, MapleBirch, Playwright, Chromium binaries,
# npm caches, and artifacts strictly under ${CE_E2E_TMP_ROOT:-/tmp/ce-yanling-cloudshell}.
# Never modifies or creates any file inside the repository.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd -P)"

# Exact pinned runtime host & tooling versions (parity with .github/workflows/e2e-browser.yml)
DOL_SOURCE_REPO="https://gitgud.io/Vrelnir/degrees-of-lewdity.git"
DOL_VERSION="0.5.13.8"
DOL_COMMIT="fa81d94d1d2cdb582e957c9ff40ec7c1a5c343ad"
DONOR_MODLOADER_ZIP_URL="https://github.com/Lyoko-Jeremie/DoLModLoaderBuild/releases/download/v2.101.1-dol-0.5.12.13-update-submodule-210d837b351ae70dc58ff2b5393aa5fd0c1a2cf3/DoL-ModLoader-2.101.1-dol-0.5.12.13-update-submodule-210d837b351ae70dc58ff2b5393aa5fd0c1a2cf3.zip"
DONOR_MODLOADER_ZIP_SHA256="c7c1039c3a380e2608fa3366e431791174e45f064004b9dcb6ec0fdcc6091f72"
DEFAULT_MAPLEBIRCH_ZIP_URL="https://github.com/MaplebirchLeaf/SCML-DOL-maplebirchFramework/releases/download/maplebirch-release-v5.6.7/maplebirch-0.5.13.8-v5.6.7.mod.zip"
DEFAULT_MAPLEBIRCH_ZIP_SHA256="082b6d0dba8cc4fd8434c737e2eafa7e869d8c194a7e842070b6182c666739fa"
PLAYWRIGHT_VERSION="1.65.2"

TMP_ROOT="${CE_E2E_TMP_ROOT:-/tmp/ce-yanling-cloudshell}"
SMOKE_ONLY=false
PRESETS_ONLY=false
SHARD_INDEX="0"
SHARD_COUNT="1"
DOMAIN_FILTER=""
DEEP_STEPS=""
KEEP_CACHE=false

usage() {
  cat <<'EOF'
Usage: tools/run_yanling_e2e_cloudshell.sh [options]

Runs real-browser Yanling E2E verification (DoL 0.5.13.8 + ModLoader + MapleBirch)
strictly inside ${CE_E2E_TMP_ROOT:-/tmp/ce-yanling-cloudshell} without polluting the repo.

Options:
  --smoke-only           Run only tools/e2e_browser_smoke.mjs
  --presets-only         Run only tools/e2e_yanling_presets_all.mjs
  --shard-index N        Shard index for preset runner (default: 0)
  --shard-count M        Total shard count for preset runner (default: 1)
  --domain DXX[,DYY]     Optional domain filter for preset runner (e.g. D05 or D01,D12B)
  --deep-steps K         Consecutive interactive clicks per scene-jump preset (default: 3)
  --keep-cache           Keep built host cache, Playwright, and Chromium under TMP_ROOT
  -h, --help             Show this help message and exit
EOF
}

while [ "$#" -gt 0 ]; do
  case "$1" in
    --smoke-only)
      SMOKE_ONLY=true
      shift
      ;;
    --presets-only)
      PRESETS_ONLY=true
      shift
      ;;
    --shard-index)
      [ "$#" -ge 2 ] || { echo "ERROR: Missing value for --shard-index" >&2; exit 2; }
      SHARD_INDEX="$2"
      shift 2
      ;;
    --shard-count)
      [ "$#" -ge 2 ] || { echo "ERROR: Missing value for --shard-count" >&2; exit 2; }
      SHARD_COUNT="$2"
      shift 2
      ;;
    --domain)
      [ "$#" -ge 2 ] || { echo "ERROR: Missing value for --domain" >&2; exit 2; }
      DOMAIN_FILTER="$2"
      shift 2
      ;;
    --deep-steps)
      [ "$#" -ge 2 ] || { echo "ERROR: Missing value for --deep-steps" >&2; exit 2; }
      DEEP_STEPS="$2"
      shift 2
      ;;
    --keep-cache)
      KEEP_CACHE=true
      shift
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "ERROR: Unknown argument: $1" >&2
      usage >&2
      exit 2
      ;;
  esac
done

if [ "$SMOKE_ONLY" = "true" ] && [ "$PRESETS_ONLY" = "true" ]; then
  echo "ERROR: --smoke-only and --presets-only are mutually exclusive." >&2
  exit 2
fi

# Enforce non-polluting TMP_ROOT strictly outside the git repository
ABS_TMP_ROOT="$(python3 -c 'import os, sys; print(os.path.realpath(sys.argv[1]))' "$TMP_ROOT")"
case "$ABS_TMP_ROOT" in
  "$REPO_ROOT"|"$REPO_ROOT"/*)
    echo "ERROR: CE_E2E_TMP_ROOT ($ABS_TMP_ROOT) must NOT reside inside repository ($REPO_ROOT)." >&2
    exit 2
    ;;
esac

# Auto-source nvm in non-interactive Google Cloud Shell SSH sessions when node is not on PATH
if ! command -v node >/dev/null 2>&1; then
  if [ -s "/usr/local/nvm/nvm.sh" ]; then
    # shellcheck disable=SC1091
    source "/usr/local/nvm/nvm.sh"
  elif [ -s "${HOME:-}/.nvm/nvm.sh" ]; then
    # shellcheck disable=SC1091
    source "${HOME:-}/.nvm/nvm.sh"
  fi
fi

for req_bin in node npm python3 git curl sha256sum; do
  if ! command -v "$req_bin" >/dev/null 2>&1; then
    echo "ERROR: Required command not found on PATH: $req_bin" >&2
    exit 1
  fi
done

HOST_CACHE_DIR="$ABS_TMP_ROOT/host-cache"
PW_DIR="$ABS_TMP_ROOT/pw"
ARTIFACT_DIR="$ABS_TMP_ROOT/artifacts"
export PLAYWRIGHT_BROWSERS_PATH="$ABS_TMP_ROOT/ms-playwright"
export PLAYWRIGHT_DOWNLOAD_CONNECTION_TIMEOUT=120000
export npm_config_cache="$ABS_TMP_ROOT/npm-cache"

mkdir -p "$HOST_CACHE_DIR" "$PW_DIR" "$ARTIFACT_DIR" "$PLAYWRIGHT_BROWSERS_PATH" "$npm_config_cache"
WORK_TMP="$(mktemp -d "$ABS_TMP_ROOT/dol-host-build-XXXXXX")"

cleanup() {
  rm -rf "$WORK_TMP"
  if [ "$KEEP_CACHE" != "true" ]; then
    rm -rf "$HOST_CACHE_DIR" "$PW_DIR" "$PLAYWRIGHT_BROWSERS_PATH" "$npm_config_cache"
  fi
}
trap cleanup EXIT

GIT_STATUS_BEFORE="$(git -C "$REPO_ROOT" status --porcelain)"

echo "[1/5] Running strict 5-source static audit gate..."
node "$REPO_ROOT/tools/audit_yanling_5source.js" --strict

HOST_HTML="$HOST_CACHE_DIR/DoL-0.5.13.8-ModLoader.html"
MAPLEBIRCH_ZIP="$HOST_CACHE_DIR/maplebirch-0.5.13.8-v5.6.7.mod.zip"

echo "[2/5] Preparing DoL $DOL_VERSION ModLoader host & MapleBirch ZIP under $HOST_CACHE_DIR..."
if [ ! -f "$MAPLEBIRCH_ZIP" ]; then
  curl -fsSL --proto '=https' --proto-redir '=https' --tlsv1.2 --retry 3 \
    -o "$WORK_TMP/maplebirch-0.5.13.8-v5.6.7.mod.zip" "$DEFAULT_MAPLEBIRCH_ZIP_URL"
  printf '%s  %s\n' "$DEFAULT_MAPLEBIRCH_ZIP_SHA256" "$WORK_TMP/maplebirch-0.5.13.8-v5.6.7.mod.zip" | sha256sum -c -
  mv "$WORK_TMP/maplebirch-0.5.13.8-v5.6.7.mod.zip" "$MAPLEBIRCH_ZIP"
fi

if [ ! -f "$HOST_HTML" ]; then
  git init "$WORK_TMP/dol"
  git -C "$WORK_TMP/dol" remote add origin "$DOL_SOURCE_REPO"
  git -C "$WORK_TMP/dol" fetch --depth 1 origin "$DOL_COMMIT"
  git -C "$WORK_TMP/dol" checkout --detach "$DOL_COMMIT"
  test "$(git -C "$WORK_TMP/dol" rev-parse HEAD)" = "$DOL_COMMIT"
  chmod +x "$WORK_TMP/dol/compile.sh" "$WORK_TMP/dol/devTools/tweego/tweego_linux64"
  (
    cd "$WORK_TMP/dol"
    FORCE_VERSION="$DOL_VERSION" ./compile.sh
  )
  curl -fsSL --proto '=https' --proto-redir '=https' --tlsv1.2 --retry 3 \
    -o "$WORK_TMP/donor-modloader.zip" "$DONOR_MODLOADER_ZIP_URL"
  printf '%s  %s\n' "$DONOR_MODLOADER_ZIP_SHA256" "$WORK_TMP/donor-modloader.zip" | sha256sum -c -
  python3 "$REPO_ROOT/tools/prepare_dol_0_5_13_8_host.py" \
    --vanilla-html "$WORK_TMP/dol/Degrees of Lewdity $DOL_VERSION.html" \
    --donor-zip "$WORK_TMP/donor-modloader.zip" \
    --exclude-embedded-mods "" \
    --output "$WORK_TMP/DoL-0.5.13.8-ModLoader.html"
  mv "$WORK_TMP/DoL-0.5.13.8-ModLoader.html" "$HOST_HTML"
fi

echo "[3/5] Installing Playwright@$PLAYWRIGHT_VERSION & Chromium strictly under $ABS_TMP_ROOT..."
if [ ! -x "$PW_DIR/node_modules/.bin/playwright" ]; then
  npm install --prefix "$PW_DIR" --no-save "playwright@$PLAYWRIGHT_VERSION"
fi
if [ "$(id -u)" -eq 0 ] || sudo -n true 2>/dev/null; then
  "$PW_DIR/node_modules/.bin/playwright" install --with-deps chromium
else
  "$PW_DIR/node_modules/.bin/playwright" install chromium
fi

SUMMARY_FILE="$ARTIFACT_DIR/cloudshell-e2e-summary.md"
: > "$SUMMARY_FILE"

if [ "$PRESETS_ONLY" != "true" ]; then
  echo "[4/5] Running interactive real-browser smoke suite (e2e_browser_smoke.mjs)..."
  NODE_PATH="$PW_DIR/node_modules" node "$REPO_ROOT/tools/e2e_browser_smoke.mjs" \
    --host-html "$HOST_HTML" \
    --maplebirch-zip "$MAPLEBIRCH_ZIP" \
    --ce-root "$REPO_ROOT" \
    --output-dir "$ARTIFACT_DIR/smoke" \
    --summary-file "$SUMMARY_FILE"
fi

if [ "$SMOKE_ONLY" != "true" ]; then
  echo "[5/5] Running sharded deep gameplay preset E2E suite (e2e_yanling_presets_all.mjs)..."
  PRESET_ARGS=(
    --host-html "$HOST_HTML"
    --maplebirch-zip "$MAPLEBIRCH_ZIP"
    --ce-root "$REPO_ROOT"
    --output-dir "$ARTIFACT_DIR/presets"
    --shard-index "$SHARD_INDEX"
    --shard-count "$SHARD_COUNT"
    --summary-file "$SUMMARY_FILE"
  )
  if [ -n "$DOMAIN_FILTER" ]; then
    PRESET_ARGS+=(--domain "$DOMAIN_FILTER")
  fi
  if [ -n "$DEEP_STEPS" ]; then
    PRESET_ARGS+=(--deep-steps "$DEEP_STEPS")
  fi
  NODE_PATH="$PW_DIR/node_modules" node "$REPO_ROOT/tools/e2e_yanling_presets_all.mjs" "${PRESET_ARGS[@]}"
fi

GIT_STATUS_AFTER="$(git -C "$REPO_ROOT" status --porcelain)"
if [ "$GIT_STATUS_BEFORE" != "$GIT_STATUS_AFTER" ]; then
  echo "ERROR: Repository working tree changed during E2E execution!" >&2
  exit 1
fi

echo "PASS: Cloud Shell Yanling real-browser E2E finished cleanly. Reports saved under: $ARTIFACT_DIR"
