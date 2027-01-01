#!/usr/bin/env bash
set -euo pipefail

MODE="symlink" # symlink | copy
CLEAN_LEGACY=0

for arg in "$@"; do
  case "$arg" in
    symlink|copy) MODE="$arg" ;;
    --clean-legacy) CLEAN_LEGACY=1 ;;
    *)
      echo "Usage: ./install.sh [symlink|copy] [--clean-legacy]" >&2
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

# 4. Install statusline.sh
cp "$REPO_ROOT/cli/statusline.sh" "$AGY_CLI_DIR/statusline.sh"
chmod +x "$AGY_CLI_DIR/statusline.sh"
echo "  [+] Installed $AGY_CLI_DIR/statusline.sh"

# 5. Install MY_STYLE.md (preserving any existing file)
if [[ ! -f "$GEMINI_DIR/MY_STYLE.md" ]]; then
  cp "$REPO_ROOT/MY_STYLE.example.md" "$GEMINI_DIR/MY_STYLE.md"
  echo "  [+] Created $GEMINI_DIR/MY_STYLE.md"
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
