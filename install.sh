#!/usr/bin/env bash
set -euo pipefail

MODE="${1:-symlink}" # symlink | copy
REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
GEMINI_DIR="$HOME/.gemini"
DST_SKILLS="$GEMINI_DIR/skills"

echo "=================================================="
echo "  >> BREWJUNK SKILLS  |  Installer ($MODE)"
echo "=================================================="

mkdir -p "$DST_SKILLS"

for dir in "$REPO_ROOT"/skills/*/; do
  name="$(basename "$dir")"
  target="$DST_SKILLS/$name"
  rm -rf "$target"
  if [[ "$MODE" == "copy" ]]; then
    cp -R "$dir" "$target"
  else
    ln -s "$dir" "$target"
  fi
  echo "  [+] Installed /$name"
done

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
echo "Done! Skills ready in Gemini CLI."
