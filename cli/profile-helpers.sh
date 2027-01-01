# Source this file from ~/.bashrc or ~/.zshrc:
#   source "<path-to-brewjunk-skills>/cli/profile-helpers.sh"

_brewjunk_launch_tab() {
  local role="$1"
  local init_mode="$2"
  local default_model="$3"
  shift 3

  local tab_id
  if [ -r /proc/sys/kernel/random/uuid ]; then
    tab_id="$(cat /proc/sys/kernel/random/uuid)"
    tab_id="${tab_id//-/}"
  elif command -v uuidgen >/dev/null 2>&1; then
    tab_id="$(uuidgen)"
    tab_id="${tab_id//-/}"
  else
    tab_id="$$-$(date +%s)"
  fi

  local tmp_dir="${TMPDIR:-/tmp}"
  tmp_dir="${tmp_dir%/}"
  local mode_file="${tmp_dir}/brewjunk-mode-${tab_id}.txt"

  local has_model=0
  local arg
  for arg in "$@"; do
    case "$arg" in
      --model|--model=*|-m|-m=*)
        has_model=1
        break
        ;;
    esac
  done

  (
    trap 'rm -f "$mode_file"' EXIT INT TERM
    export BREWJUNK_ROLE="$role"
    export BREWJUNK_TAB_ID="$tab_id"
    export BREWJUNK_INIT_MODE="$init_mode"

    if [ -t 1 ]; then
      printf '\033]0;< %s > %s\007' "$role" "$(basename "$PWD")"
    fi

    if [ "$has_model" -eq 1 ]; then
      agy "--mode=${init_mode}" "$@"
    else
      agy "--mode=${init_mode}" "--model=${default_model}" "$@"
    fi
  )
}

agy-arch() {
  _brewjunk_launch_tab "ARCHITECT" "plan" "gemini-4-neon-high" "$@"
}

agy-build() {
  _brewjunk_launch_tab "BUILDER" "accept-edits" "gemini-helium-medium" "$@"
}
