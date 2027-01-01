#!/usr/bin/env bash
set -euo pipefail

MODE="symlink" # symlink | copy
CLEAN_LEGACY=0
SKIP_STATUS_LINE=0

for arg in "$@"; do
  case "$arg" in
    symlink|copy) MODE="$arg" ;;
    --clean-legacy) CLEAN_LEGACY=1 ;;
    --skip-status-line) SKIP_STATUS_LINE=1 ;;
    *)
      echo "Usage: ./install.sh [symlink|copy] [--clean-legacy] [--skip-status-line]" >&2
      exit 1
      ;;
  esac
done

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
GEMINI_DIR="$HOME/.gemini"
DST_SKILLS="$GEMINI_DIR/skills"
DST_AGENTS="$GEMINI_DIR/config/agents"
AGY_CLI_DIR="$GEMINI_DIR/antigravity-cli"

echo "=================================================="
echo "  >> BREWJUNK SKILLS  |  Installer ($MODE)"
echo "=================================================="

mkdir -p "$DST_SKILLS" "$DST_AGENTS" "$AGY_CLI_DIR"

# 1. Optional cleanup of replaced/retired legacy skills
LEGACY_SKILLS=("architect" "clear-head-onward" "code-review" "create-job" "diagnosing-bugs" "handle-git" "handoff" "implement" "review" "ship")
FOUND_LEGACY=()
for name in "${LEGACY_SKILLS[@]}"; do
  if [[ -e "$DST_SKILLS/$name" || -L "$DST_SKILLS/$name" ]]; then
    FOUND_LEGACY+=("$name")
  fi
done

if (( ${#FOUND_LEGACY[@]} > 0 )); then
  if (( CLEAN_LEGACY == 1 )); then
    for name in "${FOUND_LEGACY[@]}"; do
      target="$DST_SKILLS/$name"
      if [[ -L "$target" ]]; then rm -f "$target"; else rm -rf "$target"; fi
      echo "  [-] Removed legacy skill: $name"
    done
  else
    echo "  [!] Legacy skills detected: ${FOUND_LEGACY[*]}"
    echo "      Re-run with --clean-legacy to remove them."
  fi
fi

if (( CLEAN_LEGACY == 1 )) && [[ -e "$DST_SKILLS/README.md" || -L "$DST_SKILLS/README.md" ]]; then
  rm -f "$DST_SKILLS/README.md"
  echo "  [-] Removed stray skills/README.md"
fi

# 2. Install all 13 skills
for dir in "$REPO_ROOT"/skills/*/; do
  name="$(basename "$dir")"
  target="$DST_SKILLS/$name"
  if [[ -L "$target" ]]; then rm -f "$target"; else rm -rf "$target"; fi
  if [[ "$MODE" == "copy" ]]; then cp -R "$dir" "$target"; else ln -s "$dir" "$target"; fi
  echo "  [+] Installed skill /$name"
done

# 3. Install persistent architect & builder custom agents
for dir in "$REPO_ROOT"/agents/*/; do
  name="$(basename "$dir")"
  target="$DST_AGENTS/$name"
  if [[ -L "$target" ]]; then rm -f "$target"; else rm -rf "$target"; fi
  if [[ "$MODE" == "copy" ]]; then cp -R "$dir" "$target"; else ln -s "$dir" "$target"; fi
  echo "  [+] Installed agent $name"
done

# 4. Install statusline.js, mode-gate.js & statusline.sh, merge settings.json and hooks.json
if (( SKIP_STATUS_LINE == 0 )); then
  STATUS_JS_DST="$AGY_CLI_DIR/statusline.js"
  MODE_GATE_DST="$AGY_CLI_DIR/mode-gate.js"
  STATUS_SH_DST="$AGY_CLI_DIR/statusline.sh"

  cp "$REPO_ROOT/cli/statusline.js" "$STATUS_JS_DST"
  cp "$REPO_ROOT/cli/mode-gate.js" "$MODE_GATE_DST"
  cp "$REPO_ROOT/cli/statusline.sh" "$STATUS_SH_DST"
  chmod +x "$STATUS_JS_DST" "$MODE_GATE_DST" "$STATUS_SH_DST"
  echo "  [+] Installed $STATUS_JS_DST"
  echo "  [+] Installed $MODE_GATE_DST"
  echo "  [+] Installed $STATUS_SH_DST"

  CONFIG_DIR="$GEMINI_DIR/config"
  mkdir -p "$CONFIG_DIR"
  SETTINGS_PATH="$AGY_CLI_DIR/settings.json"
  HOOKS_PATH="$CONFIG_DIR/hooks.json"

  if command -v node >/dev/null 2>&1; then
    node -e '
const fs = require("fs");
const [settingsPath, statusJsDst, hooksPath, modeGateDst] = process.argv.slice(1);

function loadJson(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const raw = fs.readFileSync(filePath, "utf8");
  if (!raw.trim()) return {};
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    console.error(`[ERROR] Malformed JSON in ${filePath}: ${err.message}`);
    process.exit(1);
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    console.error(`[ERROR] Expected top-level JSON object in ${filePath}`);
    process.exit(1);
  }
  return parsed;
}

function saveJson(filePath, data) {
  if (fs.existsSync(filePath)) {
    fs.copyFileSync(filePath, `${filePath}.bak`);
  }
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + "\n", "utf8");
}

const settings = loadJson(settingsPath);
const hooks = loadJson(hooksPath);

settings.statusLine = {
  type: "command",
  command: `node "${statusJsDst}"`,
  enabled: true,
  stack_with_default: true,
};
hooks["brewjunk-mode-gate"] = {
  PreInvocation: [
    {
      type: "command",
      command: `node "${modeGateDst}"`,
      timeout: 5,
    },
  ],
};

saveJson(settingsPath, settings);
saveJson(hooksPath, hooks);
' "$SETTINGS_PATH" "$STATUS_JS_DST" "$HOOKS_PATH" "$MODE_GATE_DST"
    echo "  [+] Configured Node statusLine in $SETTINGS_PATH (backup: settings.json.bak if existed)"
    echo "  [+] Configured brewjunk-mode-gate PreInvocation hook in $HOOKS_PATH"
  else
    echo "  [!] Warning: node not found on PATH; skipped merging $SETTINGS_PATH and $HOOKS_PATH"
  fi
fi

# 5. Install MY_STYLE.md at ~/.gemini/MY_STYLE.md (migrate from skills/ if needed)
if [[ ! -f "$GEMINI_DIR/MY_STYLE.md" ]]; then
  if [[ -f "$DST_SKILLS/MY_STYLE.md" ]]; then
    mv "$DST_SKILLS/MY_STYLE.md" "$GEMINI_DIR/MY_STYLE.md"
    echo "  [+] Migrated MY_STYLE.md -> $GEMINI_DIR/MY_STYLE.md"
  else
    cp "$REPO_ROOT/MY_STYLE.example.md" "$GEMINI_DIR/MY_STYLE.md"
    echo "  [+] Created $GEMINI_DIR/MY_STYLE.md"
  fi
else
  echo "  [=] Preserved existing $GEMINI_DIR/MY_STYLE.md"
fi

# 6. Ensure ~/.gitignore_global ignores .agent/
GLOBAL_IGNORE="$HOME/.gitignore_global"
touch "$GLOBAL_IGNORE"
if ! grep -qx '\.agent/' "$GLOBAL_IGNORE"; then
  echo '.agent/' >> "$GLOBAL_IGNORE"
  echo "  [+] Added .agent/ to $GLOBAL_IGNORE"
fi

if [[ -z "$(git config --global core.excludesfile || true)" ]]; then
  git config --global core.excludesfile "$GLOBAL_IGNORE"
  echo "  [+] Configured git core.excludesfile -> $GLOBAL_IGNORE"
fi

echo ""
echo "Done! Skills & agents ready in Gemini / Antigravity CLI."
echo "Optional: source \"$REPO_ROOT/cli/profile-helpers.sh\" in ~/.bashrc or ~/.zshrc for agy-arch / agy-build."

