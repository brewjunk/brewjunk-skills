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

_brewjunk_parse_args() {
  local expect_val=""
  local arg val
  for arg in "$@"; do
    if [ -n "$expect_val" ]; then
      if [ -n "$arg" ]; then
        if [ "$expect_val" = "model" ]; then
          effective_model="$arg"
        elif [ "$expect_val" = "mode" ]; then
          effective_mode="$arg"
        fi
      fi
      expect_val=""
      continue
    fi
    case "$arg" in
      --model=*|-m=*)
        if [ "$has_model" -eq 0 ]; then
          has_model=1
          val="${arg#*=}"
          if [ -n "$val" ]; then
            effective_model="$val"
          fi
        fi
        ;;
      --model|-m)
        if [ "$has_model" -eq 0 ]; then
          has_model=1
          expect_val="model"
        fi
        ;;
      --agent=*)
        has_agent=1
        ;;
      --agent)
        has_agent=1
        expect_val="agent"
        ;;
      --mode=*)
        if [ "$has_mode" -eq 0 ]; then
          has_mode=1
          val="${arg#*=}"
          if [ -n "$val" ]; then
            effective_mode="$val"
          fi
        fi
        ;;
      --mode)
        if [ "$has_mode" -eq 0 ]; then
          has_mode=1
          expect_val="mode"
        fi
        ;;
    esac
  done
}

_brewjunk_launch_tab() {
  local role="$1"
  local agent_name="$2"
  local init_mode="$3"
  local default_model="$4"
  shift 4

  local tab_id
  tab_id="$(_brewjunk_tab_id)"

  local tmp_dir="${TMPDIR:-/tmp}"
  tmp_dir="${tmp_dir%/}"
  local mode_file="${tmp_dir}/brewjunk-mode-${tab_id}.txt"
  local timer_file="${tmp_dir}/brewjunk-timer-${tab_id}.json"
  find "$tmp_dir" -maxdepth 1 -type f \( -name 'brewjunk-mode-*.txt' -o -name 'brewjunk-mode-*.tmp.*' -o -name 'brewjunk-timer-*.json' -o -name 'brewjunk-timer-*.tmp.*' \) -mmin +1440 -delete 2>/dev/null || true

  local has_model=0
  local has_agent=0
  local has_mode=0
  local effective_model="$default_model"
  local effective_mode="$init_mode"
  _brewjunk_parse_args "$@"

  (
    trap 'unset BREWJUNK_ROLE BREWJUNK_TAB_ID BREWJUNK_INIT_MODE BREWJUNK_MODEL; rm -f "$mode_file" "$timer_file"; find "$tmp_dir" -maxdepth 1 -type f \( -name "brewjunk-mode-${tab_id}.tmp.*" -o -name "brewjunk-timer-${tab_id}.tmp.*" \) -delete 2>/dev/null || true' EXIT INT TERM
    export BREWJUNK_ROLE="$role"
    export BREWJUNK_TAB_ID="$tab_id"
    export BREWJUNK_INIT_MODE="$effective_mode"
    export BREWJUNK_MODEL="$effective_model"

    if [ -t 1 ]; then
      printf '\033]0;< %s > %s\007' "$role" "$(basename "$PWD")"
    fi

    if [ "$has_mode" -eq 0 ]; then
      set -- "--mode=${init_mode}" "$@"
    fi
    if [ "$has_agent" -eq 0 ]; then
      set -- "--agent=${agent_name}" "$@"
    fi
    if [ "$has_model" -eq 0 ]; then
      set -- "--model=${default_model}" "$@"
    fi
    agy "$@"
  )
}

agy-arch() {
  _brewjunk_launch_tab "ARCHITECT" "architect" "plan" "gemini-4-neon-high" "$@"
}

agy-build() {
  _brewjunk_launch_tab "BUILDER" "builder" "accept-edits" "gemini-helium-medium" "$@"
}
