# CODEBASE_MAP.md — brewjunk-skills (v1.1)

Compact structural index of repository files and public entry points.

## Tree

```text
brewjunk-skills/
├── agents/
│   ├── architect/agent.md      # Persistent Architect role (read-only on app code & Git)
│   └── builder/agent.md        # Persistent Builder role ([working], stateless allowlist)
├── cli/
│   ├── mode-gate.js            # PreInvocation hook enforcing role + live mode matrix
│   ├── profile-helpers.ps1     # PowerShell launchers: agy-arch, agy-build
│   ├── profile-helpers.sh      # POSIX Bash/Zsh launchers: agy-arch, agy-build
│   ├── statusline.js           # Node statusline renderer + temp mode-file writer (cross-platform primary)
│   ├── statusline.ps1          # PowerShell statusline fallback
│   └── statusline.sh           # POSIX Bash statusline fallback (Linux/macOS)
├── docs/
│   ├── explorer.html           # Offline monochrome interactive field guide
│   └── WORKFLOW.md             # Daily dual-tab workflow cheat sheet
├── scripts/
│   └── verify.js               # Zero-dep 4-group verification suite (skills, syntax/LF, contracts, installers)
├── skills/
│   ├── audit/SKILL.md          # /audit [dupes | lint | style]
│   ├── build/SKILL.md          # /build [go]
│   ├── create-jobs/SKILL.md    # /create-jobs [topic]
│   ├── debug/SKILL.md          # /debug <last | <symptom>>
│   ├── finish-job/SKILL.md     # /finish-job [check | release]
│   ├── init-project/SKILL.md   # /init-project [refresh]
│   ├── inspect/SKILL.md        # /inspect (no args)
│   ├── security/SKILL.md       # /security [secrets | deps]
│   ├── send-job/SKILL.md       # /send-job [job#]
│   ├── spec/SKILL.md           # /spec <brainstorm | update | write> [topic]
│   ├── spike/SKILL.md          # /spike <topic or question>
│   ├── state/SKILL.md          # /state <save | resume>
│   └── tdd/SKILL.md            # /tdd [target] (auto-invoked by /build when ## TDD Seams exists)
├── install.ps1                 # Windows installer (Junction|Copy, -CleanLegacy, -SkipStatusLine)
├── install.sh                  # Linux/macOS installer (symlink|copy, --clean-legacy, --skip-status-line)
├── MY_STYLE.example.md         # Default template for ~/.gemini/MY_STYLE.md
├── SPEC.md                     # As-built v1.1 system specification
├── AGENTS.md                   # Repo guardrails & verification commands
├── JOB-SHEET.md                # Numbered Builder-sized job checklist
└── README.md                   # Quick-start overview & 13-skill reference
```

## Public Entry Points & Contracts

- **`install.ps1`**: `param([ValidateSet("Junction","Copy")] $Mode = "Junction", [switch]$CleanLegacy, [switch]$SkipStatusLine)`
  - `Remove-TargetSafely($Path)`: reparse-point-safe removal for NTFS junctions/symlinks.
  - Installs skills/agents (`~/.gemini/`), copies `statusline.js`/`mode-gate.js`/`statusline.ps1`, merges `settings.json` & `hooks.json` (with `.bak`), migrates/creates `MY_STYLE.md`, ensures `.agent/` in `~/.gitignore_global`.
- **`install.sh`**: `./install.sh [symlink|copy] [--clean-legacy] [--skip-status-line]`
  - Full Linux/macOS parity with `install.ps1`: links/copies skills & agents, copies `statusline.js`/`mode-gate.js`/executable `statusline.sh`, Node-merges `settings.json` & `hooks.json` (with `.bak`, unless `--skip-status-line`), removes stray `skills/README.md` with `--clean-legacy`, preserves `MY_STYLE.md`, ensures `.agent/` in `~/.gitignore_global`.
- **`cli/profile-helpers.ps1`** & **`cli/profile-helpers.sh`**:
  - `agy-arch [args...]`: sets `BREWJUNK_ROLE=ARCHITECT`, `BREWJUNK_TAB_ID`, `BREWJUNK_INIT_MODE=plan`, `BREWJUNK_MODEL` (captures `--model`/`-m` or defaults to `gemini-4-neon-high`), launches `agy --mode=plan --model=gemini-4-neon-high` (clears all `BREWJUNK_*` on exit).
  - `agy-build [args...]`: sets `BREWJUNK_ROLE=BUILDER`, `BREWJUNK_TAB_ID`, `BREWJUNK_INIT_MODE=accept-edits`, `BREWJUNK_MODEL` (captures `--model`/`-m` or defaults to `gemini-helium-medium`), launches `agy --mode=accept-edits --model=gemini-helium-medium` (clears all `BREWJUNK_*` on exit).
- **`scripts/verify.js`**: `node scripts/verify.js`
  - Zero-dep 4-group self-check covering all 13 skills/2 agents frontmatter & 50-char banners, JS/PS/Bash syntax & LF line endings, runtime role+mode matrix, and isolated Windows/Bash installer smoke tests.
- **`cli/statusline.{js,ps1,sh}`**:
  - Stdin JSON `{ cycle_mode, cwd, model/thinking fields }` -> extracts active model/tier (fallback `BREWJUNK_MODEL`) -> writes 2 lines (`<cycle_mode>\n<raw_model_or_tier>`) to `<tmpdir>/brewjunk-mode-<BREWJUNK_TAB_ID>.txt` -> stdout ANSI badge (`< ARCHITECT > [think|write]` or `< BUILDER > [working|! switch to working]`). Exits silently with 0-byte stdout and no temp file if `BREWJUNK_ROLE` is unset.
- **`cli/mode-gate.js`**:
  - Stdin hook event `{ invocationNum, lastUserInput }` -> reads line 1 of `<tmpdir>/brewjunk-mode-<BREWJUNK_TAB_ID>.txt` (compatible with 1-line and 2-line files) -> stdout `{}` (allow) or `{ injectSteps, terminationBehavior: "terminate" }` (block). Allows plain `agy`, `/debug`, and non-BrewJunk commands.
- **`skills/*/SKILL.md`**:
  - YAML frontmatter (`name`, `description`, `argument-hint` except `/inspect`, `disable-model-invocation: true` except `/tdd`) + `## Step 0: Strict Argument Gate` + 50-char ASCII banner.
