#!/usr/bin/env bash
set -euo pipefail

MODE="${1:-symlink}" # symlink | copy
REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
GEMINI_DIR="$HOME/.gemini"
DST_SKILLS="$GEMINI_DIR/skills"
DST_AGENTS="$GEMINI_DIR/config/agents"
AGY_CLI_DIR="$GEMINI_DIR/antigravity-cli"

echo "=================================================="
echo "  >> BREWJUNK SKILLS  |  Installer ($MODE)"
echo "=================================================="

mkdir -p "$DST_SKILLS" "$DST_AGENTS" "$AGY_CLI_DIR"

for dir in "$REPO_ROOT"/skills/*/; do
  name="$(basename "$dir")"
  target="$DST_SKILLS/$name"
  rm -rf "$target"
  if [[ "$MODE" == "copy" ]]; then cp -R "$dir" "$target"; else ln -s "$dir" "$target"; fi
  echo "  [+] Installed skill /$name"
done

for dir in "$REPO_ROOT"/agents/*/; do
  name="$(basename "$dir")"
  target="$DST_AGENTS/$name"
  rm -rf "$target"
  if [[ "$MODE" == "copy" ]]; then cp -R "$dir" "$target"; else ln -s "$dir" "$target"; fi
  echo "  [+] Installed agent $name"
done

cp "$REPO_ROOT/cli/statusline.sh" "$AGY_CLI_DIR/statusline.sh"
chmod +x "$AGY_CLI_DIR/statusline.sh"
echo "  [+] Installed $AGY_CLI_DIR/statusline.sh"

if [[ ! -f "$GEMINI_DIR/MY_STYLE.md" ]]; then
  cp "$REPO_ROOT/MY_STYLE.example.md" "$GEMINI_DIR/MY_STYLE.md"
  echo "  [+] Created $GEMINI_DIR/MY_STYLE.md"
else
  echo "  [=] Preserved existing $GEMINI_DIR/MY_STYLE.md"
fi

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
