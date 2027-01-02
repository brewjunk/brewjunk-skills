# CODEBASE_MAP.md — brewjunk-skills (v1.1)

Compact structural index of repository files and public entry points.

## Tree

```text
brewjunk-skills/
├── agents/
│   ├── architect/agent.md      # Persistent Architect role (read-only on app code & Git)
│   ├── builder/agent.md        # Persistent Builder role ([working], stateless allowlist)
│   └── inspector/agent.md      # Blind, read-only auto-inspector invoked by cli/run-inspect.js
├── cli/
│   ├── mode-gate.js            # PreInvocation hook enforcing role + live mode matrix
│   ├── profile-helpers.ps1     # PowerShell launchers: agy-arch, agy-build
│   ├── profile-helpers.sh      # POSIX Bash/Zsh launchers: agy-arch, agy-build
│   ├── refs/                   # 9 lazy-loaded skill & TDD reference files (incl. tdd.md)
│   ├── run-inspect.js          # Bounded 2-pass blind auto-inspect controller for /build
│   ├── statusline.js           # Node statusline renderer + 3-line atomic mode-file writer
│   ├── tool-gate.js            # PreToolUse hook enforcing role write/secret/shell/task rules
│   ├── tool-gate-policy.js     # Architect & Builder run_command policy helper for tool-gate.js
│   ├── tool-gate-secrets.js    # Secret-leak guard helper for tool-gate.js
│   ├── tool-gate-shell.js      # Shell command parser helper for tool-gate.js
│   └── worktree-hash.js        # Deterministic worktree hash for Builder/Inspect receipts
├── docs/
│   ├── explorer.html           # Offline monochrome interactive field guide
│   └── WORKFLOW.md             # Daily dual-tab workflow cheat sheet
├── scripts/
│   └── verify.js               # Zero-dep 4-group verification suite (skills, syntax/LF, contracts, installers)
├── skills/
│   ├── audit/SKILL.md          # /audit [dupes | lint | style | security]
│   ├── build/SKILL.md          # /build [go] [--force] [--no-inspect] (auto-reads cli/refs/tdd.md; runs run-inspect.js)
│   ├── create-jobs/SKILL.md    # /create-jobs [topic]
│   ├── debug/SKILL.md          # /debug <last | <symptom>>
│   ├── finish-job/SKILL.md     # /finish-job [check | release]
│   ├── init-project/SKILL.md   # /init-project [refresh]
│   ├── inspect/SKILL.md        # /inspect (no args; allowed in [think] or [write])
│   ├── send-job/SKILL.md       # /send-job [job#]
│   ├── spec/SKILL.md           # /spec <brainstorm | update | write> [topic]
│   ├── spike/SKILL.md          # /spike <topic or question>
│   └── state/SKILL.md          # /state <save | resume>
├── install.ps1                 # Windows installer (Junction|Copy, -CleanLegacy, -SkipStatusLine, -SkipProfile, -ProfilePath)
├── install.sh                  # Linux/macOS installer (symlink|copy, --clean-legacy, --skip-status-line, --skip-profile)
├── MY_STYLE.example.md         # Default template for ~/.gemini/MY_STYLE.md
├── SPEC.md                     # As-built v1.1 system specification
├── AGENTS.md                   # Repo guardrails & verification commands
├── JOB-SHEET.md                # Active numbered Builder-sized job checklist + Next Job #:
├── COMPLETED-JOBS.md           # Archived completed jobs (never auto-read unless requested)
└── README.md                   # Quick-start overview & 11-skill reference
```

## Public Entry Points & Contracts

- **`install.ps1`**: `param([ValidateSet("Junction","Copy")] $Mode = "Junction", [switch]$CleanLegacy, [switch]$SkipStatusLine, [switch]$SkipProfile, [string]$ProfilePath = "")`
  - `Remove-TargetSafely($Path)`: reparse-point-safe removal for NTFS junctions/symlinks (including dangling junctions via `Get-Item -Force`).
  - Installs 11 skills & 3 agents (`architect`, `builder`, `inspector` in `~/.gemini/`), links/copies runtime scripts + `refs/` (Junction/Copy) to `~/.gemini/antigravity-cli/brewjunk/`, merges `settings.json` & `hooks.json` (`PreInvocation` + `PreToolUse`, preserving `statusLine.previous` and immutable `.bak`), migrates/creates `MY_STYLE.md`, ensures `.agent/` in `~/.gitignore_global` or `~/.config/git/ignore`.
- **`install.sh`**: `./install.sh [symlink|copy] [--clean-legacy] [--skip-status-line] [--skip-profile]`
  - Full Linux/macOS parity with `install.ps1`: links/copies 11 skills & 3 agents (`architect`, `builder`, `inspector`), links/copies runtime scripts + `refs/` (symlink/copy) to `~/.gemini/antigravity-cli/brewjunk/`, Node-merges `settings.json` & `hooks.json` (`PreInvocation` + `PreToolUse`, immutable `.bak`, unless `--skip-status-line`), removes stray `skills/README.md` with `--clean-legacy`, preserves `MY_STYLE.md`, ensures `.agent/` in global gitignore.
- **`cli/profile-helpers.ps1`** & **`cli/profile-helpers.sh`**:
  - `agy-arch [args...]`: sets `BREWJUNK_ROLE=ARCHITECT`, `BREWJUNK_TAB_ID`, `BREWJUNK_INIT_MODE=plan`, `BREWJUNK_MODEL` (captures `--model`/`-m` or defaults to `gemini-4-neon-high`), launches `agy --agent=architect --mode=plan --model=gemini-4-neon-high` (clears all `BREWJUNK_*` on exit).
  - `agy-build [args...]`: sets `BREWJUNK_ROLE=BUILDER`, `BREWJUNK_TAB_ID`, `BREWJUNK_INIT_MODE=accept-edits`, `BREWJUNK_MODEL` (captures `--model`/`-m` or defaults to `gemini-helium-medium`), launches `agy --agent=builder --mode=accept-edits --model=gemini-helium-medium` (clears all `BREWJUNK_*` on exit).
- **`scripts/verify.js`**: `node scripts/verify.js`
  - Zero-dep 4-group self-check covering all 11 skills & 3 agents (`architect`, `builder`, `inspector`) frontmatter & 50-char banners, JS/PS/Bash syntax & LF line endings, runtime role+mode+tool-gate+`run-inspect.js` matrix, and hardened isolated Windows/Bash installer smoke tests.
- **`cli/statusline.js`**:
  - Stdin JSON `{ cycle_mode, cwd, model/thinking fields }` -> extracts active model/tier (fallback `BREWJUNK_MODEL`) -> atomically writes 3 lines (`<cycle_mode>\n<model>\n<thinkingLevel>`) to `<tmpdir>/brewjunk-mode-<BREWJUNK_TAB_ID>.txt` -> stdout ANSI badge (`< ARCHITECT > [think|write]` or `< BUILDER > [working|! switch to working]`). Exits silently with 0-byte stdout and no temp file if `BREWJUNK_ROLE` is unset.
- **`cli/mode-gate.js`**:
  - Stdin hook event `{ invocationNum, lastUserInput }` -> reads line 1 of `<tmpdir>/brewjunk-mode-<BREWJUNK_TAB_ID>.txt` (compatible with 1-, 2-, and 3-line files) -> stdout `{}` (allow) or `{ injectSteps, terminationBehavior: "terminate" }` (block). Allows plain `agy`, `/debug`, `/inspect` in `[think]` or `[write]`, and non-BrewJunk commands.
- **`cli/tool-gate.js`** (`cli/tool-gate-policy.js`, `cli/tool-gate-secrets.js`, `cli/tool-gate-shell.js`):
  - `PreToolUse` hook enforcing role write boundaries (e.g., denying Builder writes to `SPEC.md`), read-only Architect Git/command allow-lists, Builder commit/push/shell-write guards, secret-leak checks, and `manage_task` `send_input` blocks when `BREWJUNK_ROLE` is set; returns `{"decision":"allow"}` for plain `agy`.
- **`cli/worktree-hash.js`**:
  - Outputs a deterministic hash of the current Git worktree for `.agent/LAST_RESULT.md` and `/finish-job` freshness checks.
- **`cli/run-inspect.js`**:
  - Bounded 2-pass blind auto-inspect controller for `/build`: exclusive `wx` lock (PID+TTL stale recovery), pre/post `worktree-hash.js`, shared exclusions + unborn-repo diff + binary/secret pre-scan + 100 KB cap, 2-turn `stream-json` via `agents/inspector/agent.md` with scrubbed `BREWJUNK_*` env and temp deny settings. Persists `.agent/INSPECT_STATE.json`, writes `.agent/LAST_INSPECT.md`, and maps exit codes (`0=PASS`, `1=FIX pass 1`, `3=CAP/STALL`, `2=ERROR`).
- **`skills/*/SKILL.md`**:
  - YAML frontmatter (`name`, `description`, `argument-hint` except `/inspect`, `disable-model-invocation: true` on all 11 skills) + 50-char ASCII banner + compact fallback arg guard. Detailed templates live in `cli/refs/` (installed to `~/.gemini/antigravity-cli/brewjunk/refs/`).
