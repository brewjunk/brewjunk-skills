#!/usr/bin/env bash
set -euo pipefail

MODE="symlink" # symlink | copy
CLEAN_LEGACY=0
SKIP_STATUS_LINE=0
SKIP_PROFILE=0

for arg in "$@"; do
  case "$arg" in
    symlink|copy) MODE="$arg" ;;
    --clean-legacy) CLEAN_LEGACY=1 ;;
    --skip-status-line) SKIP_STATUS_LINE=1 ;;
    --skip-profile) SKIP_PROFILE=1 ;;
    *)
      echo "Usage: ./install.sh [symlink|copy] [--clean-legacy] [--skip-status-line] [--skip-profile]" >&2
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

backup_unmanaged_dir() {
  local target="$1"
  local label="$2"
  local dst_dir name stamp bak_name bak_path suffix
  if [[ -d "$target" && ! -L "$target" && ! -e "$target/.brewjunk-managed" ]]; then
    dst_dir="$(dirname "$target")"
    name="$(basename "$target")"
    stamp="$(date +%Y%m%d-%H%M%S)"
    bak_name="${name}.bak-${stamp}"
    bak_path="${dst_dir}/${bak_name}"
    suffix=2
    while [[ -e "$bak_path" || -L "$bak_path" ]]; do
      bak_name="${name}.bak-${stamp}-${suffix}"
      bak_path="${dst_dir}/${bak_name}"
      suffix=$((suffix + 1))
    done
    mv "$target" "$bak_path"
    echo "  [!] Existing unmanaged ${label}${name} backed up -> ${bak_name}"
    return 0
  fi
  return 1
}

install_dir_set() {
  local src_dir="$1"
  local dst_dir="$2"
  local label="$3"
  local dir name target
  for dir in "$src_dir"/*/; do
    dir="${dir%/}"
    name="$(basename "$dir")"
    target="$dst_dir/$name"
    if backup_unmanaged_dir "$target" "$label"; then
      :
    elif [[ -L "$target" ]]; then
      rm -f "$target"
    else
      rm -rf "$target"
    fi
    if [[ "$MODE" == "copy" ]]; then
      cp -R "$dir" "$target"
      printf 'managed by brewjunk-skills\n' > "$target/.brewjunk-managed"
    else
      ln -s "$dir" "$target"
    fi
    echo "  [+] Installed ${label}${name}"
  done
}

mkdir -p "$DST_SKILLS" "$DST_AGENTS" "$AGY_CLI_DIR"

LEGACY_SKILLS=("architect" "clear-head-onward" "code-review" "create-job" "diagnosing-bugs" "handle-git" "handoff" "implement" "review" "security" "ship" "tdd")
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
      if ! backup_unmanaged_dir "$target" "legacy skill "; then
        if [[ -L "$target" ]]; then rm -f "$target"; else rm -rf "$target"; fi
        echo "  [-] Removed legacy skill: $name"
      fi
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

install_dir_set "$REPO_ROOT/skills" "$DST_SKILLS" "skill /"
install_dir_set "$REPO_ROOT/agents" "$DST_AGENTS" "agent "

BREWJUNK_CLI_DIR="$AGY_CLI_DIR/brewjunk"
if [[ -L "$BREWJUNK_CLI_DIR" ]]; then rm -f "$BREWJUNK_CLI_DIR"; else rm -rf "$BREWJUNK_CLI_DIR"; fi
if [[ "$MODE" == "copy" ]]; then
  cp -R "$REPO_ROOT/cli" "$BREWJUNK_CLI_DIR"
  chmod +x "$BREWJUNK_CLI_DIR"/*.js "$BREWJUNK_CLI_DIR"/*.sh
else
  ln -s "$REPO_ROOT/cli" "$BREWJUNK_CLI_DIR"
fi
echo "  [+] Installed cli/ -> $BREWJUNK_CLI_DIR ($MODE)"

for legacy_file in statusline.js mode-gate.js statusline.ps1 statusline.sh; do
  if [[ -e "$AGY_CLI_DIR/$legacy_file" || -L "$AGY_CLI_DIR/$legacy_file" ]]; then
    rm -f "$AGY_CLI_DIR/$legacy_file"
    echo "  [-] Removed legacy flat file: $AGY_CLI_DIR/$legacy_file"
  fi
done

if (( SKIP_STATUS_LINE == 0 )); then
  STATUS_JS_DST="$BREWJUNK_CLI_DIR/statusline.js"
  MODE_GATE_DST="$BREWJUNK_CLI_DIR/mode-gate.js"
  TOOL_GATE_DST="$BREWJUNK_CLI_DIR/tool-gate.js"
  TURN_TIMER_DST="$BREWJUNK_CLI_DIR/turn-timer.js"

  CONFIG_DIR="$GEMINI_DIR/config"
  mkdir -p "$CONFIG_DIR"
  SETTINGS_PATH="$AGY_CLI_DIR/settings.json"
  HOOKS_PATH="$CONFIG_DIR/hooks.json"

  if command -v node >/dev/null 2>&1; then
    node -e '
const fs = require("fs");
const [settingsPath, statusJsDst, hooksPath, modeGateDst, toolGateDst, turnTimerDst] = process.argv.slice(1);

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
  if (fs.existsSync(filePath) && !fs.existsSync(`${filePath}.bak`)) {
    fs.copyFileSync(filePath, `${filePath}.bak`);
  }
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + "\n", "utf8");
}

const settings = loadJson(settingsPath);
const hooks = loadJson(hooksPath);

let previousStatusLine = null;
if (settings.statusLine && typeof settings.statusLine === "object" && !Array.isArray(settings.statusLine)) {
  const existingCmd = typeof settings.statusLine.command === "string" ? settings.statusLine.command : "";
  if (!/brewjunk|antigravity-cli[/\\]statusline\.(js|ps1|sh)/i.test(existingCmd)) {
    previousStatusLine = settings.statusLine;
    console.log("  [!] Existing custom statusLine saved to statusLine.previous");
  } else if (settings.statusLine.previous !== undefined && settings.statusLine.previous !== null) {
    previousStatusLine = settings.statusLine.previous;
  }
}

settings.statusLine = {
  type: "command",
  command: `node "${statusJsDst}"`,
  enabled: true,
  stack_with_default: true,
};
if (previousStatusLine !== null) {
  settings.statusLine.previous = previousStatusLine;
}
hooks["brewjunk-mode-gate"] = {
  PreInvocation: [
    {
      type: "command",
      command: `node "${modeGateDst}"`,
      timeout: 5,
    },
  ],
};
hooks["brewjunk-tool-gate"] = {
  PreToolUse: [
    {
      matcher: "write_file|edit_file|run_command|manage_task",
      hooks: [
        {
          type: "command",
          command: `node "${toolGateDst}"`,
          timeout: 5,
        },
      ],
    },
  ],
};
hooks["brewjunk-turn-timer"] = {
  Stop: [
    {
      type: "command",
      command: `node "${turnTimerDst}"`,
      timeout: 5,
    },
  ],
};

saveJson(settingsPath, settings);
saveJson(hooksPath, hooks);
' "$SETTINGS_PATH" "$STATUS_JS_DST" "$HOOKS_PATH" "$MODE_GATE_DST" "$TOOL_GATE_DST" "$TURN_TIMER_DST"
    echo "  [+] Configured Node statusLine in $SETTINGS_PATH (backup: settings.json.bak if existed)"
    echo "  [+] Configured brewjunk-mode-gate PreInvocation hook in $HOOKS_PATH"
    echo "  [+] Configured brewjunk-tool-gate PreToolUse hook in $HOOKS_PATH"
    echo "  [+] Configured brewjunk-turn-timer Stop hook in $HOOKS_PATH"
  else
    echo "  [!] Warning: node not found on PATH; statusline.js, mode-gate.js, tool-gate.js, and worktree-hash.js require Node.js (skipped merging $SETTINGS_PATH and $HOOKS_PATH)"
  fi
fi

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

CURRENT_EXCLUDES=""
if command -v git >/dev/null 2>&1; then
  CURRENT_EXCLUDES="$(git config --global core.excludesfile 2>/dev/null || true)"
fi
XDG_GIT_IGNORE="$HOME/.config/git/ignore"
USING_XDG_IGNORE=0
if [[ -n "$CURRENT_EXCLUDES" ]]; then
  case "$CURRENT_EXCLUDES" in
    '~/'*|'~\'*) GLOBAL_IGNORE="$HOME/${CURRENT_EXCLUDES:2}" ;;
    '~') GLOBAL_IGNORE="$HOME" ;;
    *) GLOBAL_IGNORE="$CURRENT_EXCLUDES" ;;
  esac
elif [[ -f "$XDG_GIT_IGNORE" ]]; then
  GLOBAL_IGNORE="$XDG_GIT_IGNORE"
  USING_XDG_IGNORE=1
else
  GLOBAL_IGNORE="$HOME/.gitignore_global"
fi

mkdir -p "$(dirname "$GLOBAL_IGNORE")"
touch "$GLOBAL_IGNORE"
if ! grep -Eq '^[[:space:]]*\.agent/?[[:space:]]*$' "$GLOBAL_IGNORE"; then
  if [[ -s "$GLOBAL_IGNORE" ]] && [[ -n "$(tail -c 1 "$GLOBAL_IGNORE" || true)" ]]; then
    printf '\n' >> "$GLOBAL_IGNORE"
  fi
  printf '.agent/\n' >> "$GLOBAL_IGNORE"
  echo "  [+] Added .agent/ to $GLOBAL_IGNORE"
else
  echo "  [=] .agent/ already ignored in $GLOBAL_IGNORE"
fi

if [[ -z "$CURRENT_EXCLUDES" ]] && (( USING_XDG_IGNORE == 0 )) && command -v git >/dev/null 2>&1; then
  git config --global core.excludesfile "$GLOBAL_IGNORE"
  echo "  [+] Configured git core.excludesfile -> $GLOBAL_IGNORE"
fi

PRIMARY_RC="$HOME/.bashrc"
if (( SKIP_PROFILE == 0 )); then
  SHELL_NAME="$(basename "${SHELL:-}")"
  if [[ "$SHELL_NAME" == "zsh" ]]; then
    PRIMARY_RC="$HOME/.zshrc"
    SECONDARY_RC="$HOME/.bashrc"
  else
    PRIMARY_RC="$HOME/.bashrc"
    SECONDARY_RC="$HOME/.zshrc"
  fi

  RC_TARGETS=("$PRIMARY_RC")
  if [[ -f "$SECONDARY_RC" ]]; then
    RC_TARGETS+=("$SECONDARY_RC")
  fi

  SOURCE_LINE="source \"$REPO_ROOT/cli/profile-helpers.sh\""
  for rc_file in "${RC_TARGETS[@]}"; do
    touch "$rc_file"
    if ! grep -Fq "profile-helpers.sh" "$rc_file"; then
      if [[ -s "$rc_file" ]]; then
        if [[ -n "$(tail -c 1 "$rc_file" || true)" ]]; then
          printf '\n' >> "$rc_file"
        fi
        printf '\n# BrewJunk Skills (agy-arch / agy-build)\n%s\n' "$SOURCE_LINE" >> "$rc_file"
      else
        printf '# BrewJunk Skills (agy-arch / agy-build)\n%s\n' "$SOURCE_LINE" >> "$rc_file"
      fi
      echo "  [+] Wired BrewJunk helpers into $rc_file"
    else
      tmp_rc="$(mktemp)"
      updated=0
      while IFS= read -r line || [[ -n "$line" ]]; do
        if [[ ! "$line" =~ ^[[:space:]]*# && "$line" == *"profile-helpers.sh"* && "$line" != "$SOURCE_LINE" ]]; then
          printf '%s\n' "$SOURCE_LINE" >> "$tmp_rc"
          updated=1
        else
          printf '%s\n' "$line" >> "$tmp_rc"
        fi
      done < "$rc_file"
      if (( updated == 1 )); then
        cat "$tmp_rc" > "$rc_file"
        echo "  [+] Updated BrewJunk helpers path in $rc_file"
      else
        echo "  [=] BrewJunk helpers already wired in $rc_file"
      fi
      rm -f "$tmp_rc"
    fi
  done
fi

echo ""
echo "Done! Skills & agents ready in Gemini / Antigravity CLI."
if (( SKIP_PROFILE == 0 )); then
  echo "Reload your shell to enable agy-arch & agy-build:"
  echo "  source \"$PRIMARY_RC\""
fi

