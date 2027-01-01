#!/usr/bin/env bash
set -euo pipefail

raw="$(cat || true)"
upper_role="$(printf '%s' "${BREWJUNK_ROLE:-}" | tr -d '[:space:]' | tr '[:lower:]' '[:upper:]')"
if [[ "$upper_role" != "ARCHITECT" && "$upper_role" != "BUILDER" ]]; then
  exit 0
fi

mode="$(printf '%s' "$raw" | sed -n 's/.*"cycle_mode"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' | head -n1)"
cwd="$(printf '%s' "$raw" | sed -n 's/.*"cwd"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' | head -n1)"

mode="${mode:-default}"
folder="${cwd:+$(basename "$cwd")}"

model=""
model_block="$(printf '%s' "$raw" | tr '\r\n' '  ' | sed -n 's/.*"model"[[:space:]]*:[[:space:]]*{\([^}]*\)}.*/\1/p' | head -n1)"
if [[ -n "$model_block" ]]; then
  model="$(printf '%s' "$model_block" | sed -n 's/.*"display_name"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' | head -n1)"
  if [[ -z "$model" ]]; then
    model="$(printf '%s' "$model_block" | sed -n 's/.*"id"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' | head -n1)"
  fi
fi
if [[ -z "$model" ]]; then
  model="$(printf '%s' "$raw" | sed -n 's/.*"model"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' | head -n1)"
fi
if [[ -z "$model" ]]; then
  model="$(printf '%s' "$raw" | sed -n 's/.*"model_name"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' | head -n1)"
fi
if [[ -z "$model" ]]; then
  model="$(printf '%s' "$raw" | sed -n 's/.*"model_id"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' | head -n1)"
fi
if [[ -z "$model" ]]; then
  model="$(printf '%s' "$raw" | sed -n 's/.*"thinking_level"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' | head -n1)"
fi
if [[ -z "$model" ]]; then
  model="$(printf '%s' "${BREWJUNK_MODEL:-}" | sed 's/^[[:space:]]*//;s/[[:space:]]*$//')"
fi

if [[ -n "${BREWJUNK_TAB_ID:-}" ]]; then
  printf '%s\n%s' "$mode" "$model" > "${TMPDIR:-/tmp}/brewjunk-mode-${BREWJUNK_TAB_ID}.txt" 2>/dev/null || true
fi

lower_mode="$(printf '%s' "$mode" | tr '[:upper:]' '[:lower:]')"
case "$upper_role" in
  ARCHITECT)
    badge="\033[1;36m< ARCHITECT >\033[0m"
    case "$lower_mode" in
      plan) mode_badge="\033[90m[think]\033[0m" ;;
      *)    mode_badge="\033[90m[write]\033[0m" ;;
    esac
    ;;
  BUILDER)
    badge="\033[1;32m< BUILDER >\033[0m"
    case "$lower_mode" in
      accept-edits|auto) mode_badge="\033[90m[working]\033[0m" ;;
      *)                 mode_badge="\033[1;33m[! switch to working]\033[0m" ;;
    esac
    ;;
esac

printf "%b  %b  \033[90m%s\033[0m\n" "$badge" "$mode_badge" "$folder"
