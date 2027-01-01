#!/usr/bin/env bash
set -euo pipefail

raw="$(cat || true)"
mode="$(printf '%s' "$raw" | sed -n 's/.*"cycle_mode"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' | head -n1)"
cwd="$(printf '%s' "$raw" | sed -n 's/.*"cwd"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' | head -n1)"

mode="${mode:-default}"
folder="${cwd:+$(basename "$cwd")}"
role="${BREWJUNK_ROLE:-}"

if [[ -z "$role" ]]; then
  case "$mode" in
    plan) role="ARCHITECT" ;;
    accept-edits|auto) role="BUILDER" ;;
    *) role="DEFAULT" ;;
  esac
fi

upper_role="$(printf '%s' "$role" | tr '[:lower:]' '[:upper:]')"
case "$upper_role" in
  ARCHITECT) badge="\033[1;36m< ARCHITECT >\033[0m" ;;
  BUILDER)   badge="\033[1;32m< BUILDER >\033[0m" ;;
  *)         badge="\033[1;33m< ${upper_role} >\033[0m" ;;
esac

printf "%b  \033[90m[%s]  %s\033[0m\n" "$badge" "$mode" "$folder"
