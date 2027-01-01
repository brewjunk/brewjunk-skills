# Source this file from ~/.bashrc or ~/.zshrc:
#   source "<path-to-brewjunk-skills>/cli/profile-helpers.sh"

_brewjunk_tab_id() {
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
  printf '%s' "$tab_id"
}

_brewjunk_parse_model() {
  local expect_model_val=0
  local arg val
  for arg in "$@"; do
    if [ "$expect_model_val" -eq 1 ]; then
      if [ -n "$arg" ]; then
        effective_model="$arg"
      fi
      break
    fi
    case "$arg" in
      --model=*|-m=*)
        has_model=1
        val="${arg#*=}"
        if [ -n "$val" ]; then
          effective_model="$val"
        fi
        break
        ;;
      --model|-m)
        has_model=1
        expect_model_val=1
        ;;
    esac
  done
}

_brewjunk_launch_tab() {
  local role="$1"
  local init_mode="$2"
  local default_model="$3"
  shift 3

  local tab_id
  tab_id="$(_brewjunk_tab_id)"

  local tmp_dir="${TMPDIR:-/tmp}"
  tmp_dir="${tmp_dir%/}"
  local mode_file="${tmp_dir}/brewjunk-mode-${tab_id}.txt"

  local has_model=0
  local effective_model="$default_model"
  _brewjunk_parse_model "$@"

  (
    trap 'rm -f "$mode_file"' EXIT INT TERM
    export BREWJUNK_ROLE="$role"
    export BREWJUNK_TAB_ID="$tab_id"
    export BREWJUNK_INIT_MODE="$init_mode"
    export BREWJUNK_MODEL="$effective_model"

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
