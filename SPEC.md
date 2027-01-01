# brewjunk-skills — System Specification (v1.1 Baseline)

## 1. Overview

`brewjunk-skills` is a lean, token-disciplined **Dual-CLI Software Engineering System** for **Gemini & Antigravity CLI**.

It is designed as a structured assistant for engineers, idealists, and programmers to reach the software outcomes they want—**not** an autonomous software factory. Every handoff, mode switch, inspection, and Git mutation keeps the human engineer in the loop while preventing context bloat, cross-role drift, and unverified changes.

### Current System Inventory (As-Built)

| Layer | Repository Paths | Responsibility |
| :--- | :--- | :--- |
| **13 Strict-Syntax Skills** | `skills/<name>/SKILL.md` | Role-scoped slash workflows with Step 0 argument validation and uniform CLI banners. |
| **2 Persistent Agents** | `agents/architect/agent.md`, `agents/builder/agent.md` | Persistent role guardrails for Tab 1 (`Architect`) and Tab 2 (`Builder`). |
| **CLI Runtime Glue** | `cli/statusline.js`, `cli/statusline.ps1`, `cli/statusline.sh`, `cli/mode-gate.js`, `cli/profile-helpers.ps1`, `cli/profile-helpers.sh` | Tab launchers (`BREWJUNK_*` incl. `BREWJUNK_MODEL`), live `< ARCHITECT >` / `< BUILDER >` status line badges, 2-line mode+model IPC, and `PreInvocation` mode enforcement. |
| **Installers & Verify** | `install.ps1` (Windows), `install.sh` (Linux/macOS), `scripts/verify.js` | Links or copies skills, agents, CLI helpers, global coding style defaults, global `.agent/` gitignore rules, and runs automated repo verification. |
| **Templates & Docs** | `MY_STYLE.example.md`, `README.md`, `docs/WORKFLOW.md`, `docs/explorer.html` | Default global coding standards, quick-start reference, daily cheat sheet, and offline field guide. |

---

## 2. Core Flows

### Architecture & Relay Overview

```mermaid
flowchart LR
    Human["Engineer (Human Cue)"]
    subgraph Tab1["Tab 1: < ARCHITECT > (agy-arch, High)"]
        Think["[think] Read-Only\n/spec brainstorm|update, /inspect, /state resume"]
        Write["[write] Docs & Relay Only\n/init-project, /spike, /spec write, /create-jobs,\n/send-job, /state save, /audit, /security"]
        Think <-->|"Shift+Tab"| Write
    end
    subgraph Relay[".agent/ Relay (Globally Gitignored)"]
        Res[".agent/RESEARCH.md (<60 lines)"]
        Next[".agent/NEXT_TASK.md (<45 lines)"]
        Last[".agent/LAST_RESULT.md (<=12 lines)"]
        State[".agent/STATE.md (<40 lines)"]
    end
    subgraph Tab2["Tab 2: < BUILDER > (agy-build, Med/Low)"]
        Work["[working] Stateless Executor\n/build, /tdd (auto), /finish-job -> /clear"]
    end
    Rescue["Fresh High Tab (agy)\n/debug last | <symptom>"]

    Write --> Res
    Write --> Next --> Work
    Work --> Last --> Think
    Write <--> State
    Work -.->|"2-Strike BLOCKED"| Rescue
    Human -.->|"Shift+Tab / Approve"| Tab1
    Human -.->|"Run /build & /finish-job"| Tab2
```

### Daily Engineering Loop

1. **Bootstrap (once per project):** In Architect `[write]`, run `/init-project` (or `/init-project refresh`) to detect the stack, install optional zero-token local analyzers, and generate `AGENTS.md`, `GEMINI.md`, `CODEBASE_MAP.md`, `JOB-SHEET.md`, and `.jscpd.json`.
2. **Optional Research Spike:** In Architect `[write]`, run `/spike <topic or question>` to verify live docs, versions, and limits into `.agent/RESEARCH.md` (`< 60` lines), then `/clear` to drop search noise.
3. **Spec Workshop:** In Architect `[think]`, run `/spec brainstorm <topic>` or `/spec update <topic>` (auto-reads `.agent/RESEARCH.md`; zero files written). When aligned, press `Shift+Tab` to enter `[write]` and run `/spec write` to lock `SPEC.md`.
4. **Job Sheet Breakdown:** In Architect `[write]`, run `/create-jobs [topic]` to break `SPEC.md` into an ordered, numbered Builder-sized checklist (`[ ]` / `[x]`) in `JOB-SHEET.md`.
5. **Work Order Handoff:** In Architect `[write]`, run `/send-job [job#]` to inspect only live relevant code hunks and write a concise `< 45`-line work order to `.agent/NEXT_TASK.md`.
6. **Scoped Build:** In Builder `[working]`, run `/build` (prints a 3-bullet plan and waits for confirmation) or `/build go` (executes immediately). Right after Step 0 (after printing the banner and before reading/planning/executing), Builder checks that `.agent/NEXT_TASK.md` exists (stopping immediately with `[ERROR] No active job found in .agent/NEXT_TASK.md -- run /send-job in Architect first.` if missing), then runs a live thinking-level match check comparing its active tier (`Low` / `Medium` / `High`) against `## Suggested Model` in `.agent/NEXT_TASK.md`—pausing on mismatch even with `/build go` until the user switches via `/model` or replies `ok`. If `## TDD Seams` exists in `.agent/NEXT_TASK.md`, Builder auto-invokes `/tdd`. Builder runs `## Verify`, writes a `<= 12`-line receipt to `.agent/LAST_RESULT.md`, and stops.
7. **Pre-Commit Inspection (optional, recommended):** In Architect `[think]`, run `/inspect` for a blind 2-axis review (Standards first, then Spec) of Builder's uncommitted work and `.agent/LAST_RESULT.md`. Any required fixes loop back through `/send-job` -> `/build go` -> `/inspect`.
8. **Human-Cued Finish & Clear:** In Builder `[working]`, run `/finish-job [check | release]` to run secret checks, verify (reusing a fresh `PASS` receipt when unchanged), run a mandatory pre-commit check before `git add` that identifies the completed job from `.agent/NEXT_TASK.md` / `.agent/LAST_RESULT.md`, marks it `- [x] ~~...~~` in `JOB-SHEET.md` (or `TASKS.md` if present), and stages it with the Conventional Commit, then immediately delete `.agent/NEXT_TASK.md` after `git commit` succeeds (empty/`release` mode only, keeping `.agent/LAST_RESULT.md` intact), push, and include both confirmations (`JOB-SHEET.md updated` / `TASKS.md updated`, `.agent/NEXT_TASK.md deleted`) in the Compact Receipt. Always `/clear` Builder afterward.
9. **Architect Reset & Milestone Gates:**
   - Near ~140k tokens (from any stage, including brainstorming): switch Architect to `[write]` -> `/state save` -> `/clear` -> `/state resume` (in `[write]` or `[think]`).
   - At milestone checkpoints in Architect `[write]`: run `/audit [dupes | lint | style]` (`.agent/AUDIT_REPORT.md`) and `/security [secrets | deps]` (`.agent/SECURITY_AUDIT.md`).

### Live Mode Tracking, Model Capture & `PreInvocation` Mode Gate Flow

1. A tab launcher (`agy-arch` or `agy-build` from `cli/profile-helpers.ps1` or `cli/profile-helpers.sh`) sets `BREWJUNK_ROLE` (`ARCHITECT` or `BUILDER`), generates a unique `BREWJUNK_TAB_ID`, sets `BREWJUNK_INIT_MODE` (`plan` or `accept-edits`), sets `BREWJUNK_MODEL` (capturing the user-supplied `--model`/`-m` value if passed, else the role default `gemini-4-neon-high` for Architect or `gemini-helium-medium` for Builder), sets the terminal title, and launches `agy` with `--agent=architect` or `--agent=builder` (unless overridden).
2. On status updates, the CLI pipes JSON (`cycle_mode`, `cwd`, and model/thinking fields when provided) into `cli/statusline.js` (or `statusline.ps1` / `statusline.sh`), which extracts the active model/tier in priority order (`model.display_name`, `model.id`, `model` string, `model_name`, `model_id`, `thinking_level`), falls back to `BREWJUNK_MODEL`, writes 2 lines (`<cycle_mode>\n<raw_model_or_tier>`) to `<tmpdir>/brewjunk-mode-<tabId>.txt`, and prints the ANSI role + mode + folder badge.
3. When a user invokes a slash command (`invocationNum === 0`), `cli/mode-gate.js` (registered as `brewjunk-mode-gate` `PreInvocation` hook) reads line 1 of the temp file (compatible with both legacy 1-line and new 2-line files) and checks `BREWJUNK_ROLE` + live mode against the command's allowed role/mode matrix. Mismatches terminate cleanly with a corrective message (`Shift+Tab` or switch tabs).
4. When Builder runs `/build` (or `/build go`), right after the banner and before the 3-bullet plan or execution, it reads line 2 of `<tmpdir>/brewjunk-mode-<tabId>.txt` (falling back to `BREWJUNK_MODEL`), normalizes the active thinking tier (`Low` / `Medium` / `High`), and compares it against `## Suggested Model` in `.agent/NEXT_TASK.md`:
   - **Match:** prints `🟢 Thinking level match: <current> (recommended: <suggested>)` and continues normally.
   - **Mismatch:** prints `🟡 Thinking level mismatch: current is <current>, brief recommends <suggested> (run /model to switch, or reply 'ok' to proceed)` and pauses for `/model` or `ok` (even on `/build go`).
   - **Unknown:** prints `⚪ Thinking level unknown (recommended: <suggested>)` and continues without blocking.
5. On tab exit, the launcher clears all `BREWJUNK_*` environment variables (including `BREWJUNK_MODEL`), deletes its temp mode file, and restores the prior window title.

---

## 3. Data & Architecture Boundaries

### Role & Tab Isolation

- **Architect (`agents/architect/agent.md`):**
  - Strictly **read-only on application source code and Git** (never edits app code, never runs build/test commands, never runs `git add`, `git commit`, or `git push`).
  - Allowed writes (in `[write]` mode only): `SPEC.md`, `JOB-SHEET.md`, `.agent/RESEARCH.md`, `.agent/NEXT_TASK.md`, `.agent/STATE.md`, `.agent/AUDIT_REPORT.md`, `.agent/SECURITY_AUDIT.md`, and project bootstrap guides via `/init-project`.
  - Context loading order: `AGENTS.md`, `CODEBASE_MAP.md`, `.agent/RESEARCH.md`, relevant `SPEC.md` section, `JOB-SHEET.md`, and `.agent/LAST_RESULT.md` first; inspect source code selectively via `git diff --stat`, search, or targeted line ranges.
- **Builder (`agents/builder/agent.md`):**
  - Stateless scoped executor in `[working]` mode owning `/build`, `/tdd` *(auto)*, and `/finish-job`.
  - Read allowlist: reads **only** `AGENTS.md` (if present), `.agent/NEXT_TASK.md`, `.agent/LAST_RESULT.md` (when resuming `Status: PAUSED`), and the exact files under `## Read ONLY`. Never scans unrelated directories or refactors outside scope.
  - Never runs `/state`; always `/clear`s after every job (`PASS` + `/finish-job`, `BLOCKED`, or `PAUSED`).
- **Plain `agy` Isolation:**
  - When `BREWJUNK_ROLE` is unset (or neither `ARCHITECT` nor `BUILDER`), `statusline.*` exits silently with code `0`, **0-byte stdout**, and **no temp file written** (even if `BREWJUNK_TAB_ID` or `BREWJUNK_MODEL` is set), and `mode-gate.js` returns `{}` (allow). Vanilla `agy` behavior is never altered.

### Temp State File & Thinking-Tier Contract

- **File path:** `<tmpdir>/brewjunk-mode-<BREWJUNK_TAB_ID>.txt` (`%TEMP%` on Windows, `${TMPDIR:-/tmp}` on Linux/macOS).
- **2-line plain-text format (LF-delimited):**
  - Line 1: `<cycle_mode>` (`plan`, `default`, `accept-edits`, `auto`, etc.).
  - Line 2: `<raw_model_or_tier>` (trimmed model/tier string, or empty line if unknown).
- **Model extraction priority (zero-dependency across JS, PowerShell, Bash):** `model.display_name` -> `model.id` -> `model` (string) -> `model_name` -> `model_id` -> `thinking_level` -> `BREWJUNK_MODEL` env var -> empty string.
- **`mode-gate.js` compatibility:** Splits temp file content on `\r?\n` and reads line 1 only, keeping full backwards compatibility with legacy 1-line files and new 2-line files.
- **Tier normalization (`/build`):** Case-insensitive match on active model/tier string: `xhigh` or `high` -> `High`; `medium` -> `Medium`; `low` or `lite` -> `Low`; otherwise `unknown`.

### Role & Mode Enforcement Matrix (`cli/mode-gate.js`)

| Role | CLI `cycle_mode` | Display Mode | Allowed Slash Commands |
| :--- | :--- | :--- | :--- |
| `ARCHITECT` | `plan` | `[think]` | `/spec brainstorm`, `/spec update`, `/inspect`, `/state resume` |
| `ARCHITECT` | `default`, `accept-edits`, `auto` | `[write]` | `/init-project`, `/spike`, `/spec write`, `/create-jobs`, `/send-job`, `/state save`, `/state resume`, `/audit`, `/security` |
| `BUILDER` | `accept-edits`, `auto` | `[working]` | `/build`, `/tdd`, `/finish-job` |
| Any / Vanilla | Any | Any | `/debug`, non-BrewJunk commands |

*(In Builder, any `cycle_mode` outside `accept-edits`/`auto` renders `[! switch to working]` on the status line and is blocked by `mode-gate.js`.)*

### `.agent/` Relay Contract & Hard Line Budgets

All relay files live under `.agent/` and are globally gitignored via `~/.gitignore_global` (`git config --global core.excludesfile`):

- `.agent/RESEARCH.md` — `< 60` lines (pre-planning spike brief; auto-read by `/spec`, `/create-jobs`, `/send-job`).
- `.agent/NEXT_TASK.md` — `< 45` lines (must contain `Job`, `Goal`, `Suggested Model`, `Read ONLY`, `Steps`, `Guardrails`, `Verify`, and optional `TDD Seams`).
- `.agent/LAST_RESULT.md` — `<= 12` lines (Builder status receipt: `PASS`, `BLOCKED`, or `PAUSED`).
- `.agent/STATE.md` — `< 40` lines (Architect-only session checkpoint across `/clear`).
- `.agent/AUDIT_REPORT.md` — tiered zero-token hygiene findings from `/audit`.
- `.agent/SECURITY_AUDIT.md` — severity-ranked redacted findings from `/security`.

### Uniform Skill Contract (Flow, Style & Tone)

All 13 skills in `skills/<name>/SKILL.md` share one strict contract:

- **Frontmatter:** YAML header with `name` (matching folder name), concise `description`, `argument-hint` (omitted when the command accepts no arguments, i.e., `/inspect`), and `disable-model-invocation: true` on all 13 skills (keeping ambient `<skills>` prompt overhead at 0 tokens; `/build` reads `~/.gemini/skills/tdd/SKILL.md` directly when `## TDD Seams` is present).
- **Step 0 Strict Argument Gate:** Every skill validates its exact argument grammar **before any tool calls**. Missing or invalid arguments print **only** the banner + `[ERROR] ...` + `Usage:` and stop immediately.
- **ASCII Banner Format:** 50-character wide box using `=` top/bottom borders, `  >> BREWJUNK SKILLS  |  /<name>`, and a `-`-padded 50-character subtitle line `  -- [<Role> // <Subtitle>] ---...`.
- **Consistent Voice:** Direct, terse, engineer-first instructions with explicit boundaries and zero boilerplate filler across all skills, agents, and documentation.

### Install Destinations & Config Ownership

| Asset | Destination | Install Behavior |
| :--- | :--- | :--- |
| Skills (13) | `~/.gemini/skills/<name>` | Windows: NTFS Junction (default) or Copy (`-Mode Copy`). Linux/macOS: Symlink (default) or Copy (`copy`). |
| Agents (2) | `~/.gemini/config/agents/<name>` | Same link/copy mode as skills. |
| Status line & mode gate | `~/.gemini/antigravity-cli/` | Windows (`install.ps1`): copies `statusline.js`, `mode-gate.js`, `statusline.ps1`. Linux/macOS (`install.sh`): copies `statusline.js`, `mode-gate.js`, and `statusline.sh` (`chmod +x`). |
| CLI settings & hooks | `~/.gemini/antigravity-cli/settings.json`, `~/.gemini/config/hooks.json` | Both `install.ps1` (unless `-SkipStatusLine`) and `install.sh` (unless `--skip-status-line`) preserve existing keys, write `.bak` backups, write UTF-8 without BOM, and configure Node `statusLine` and `brewjunk-mode-gate` `PreInvocation` hook (`install.sh` merges via Node). |
| Coding style defaults | `~/.gemini/MY_STYLE.md` | Created from `MY_STYLE.example.md` only if missing; existing user file is always preserved. Windows also migrates legacy `~/.gemini/skills/MY_STYLE.md`. |
| Global gitignore | `~/.gitignore_global` | Ensures `.agent/` is present and sets `git config --global core.excludesfile` if unset. |

---

## 4. Edge Cases & Known Current Boundaries

### Runtime & Workflow Edge Cases

- **Wrong tab or wrong `Shift+Tab` mode:** `mode-gate.js` blocks execution before the model runs and tells the user the required role/mode vs. current role/mode. `/debug` and non-BrewJunk commands always pass through.
- **Missing temp mode file or malformed stdin JSON:** `statusline.*` silently ignores parse or temp-file write failures so the prompt never breaks; `mode-gate.js` falls back to `BREWJUNK_INIT_MODE`, then `default`, and fails open on unreadable stdin.
- **Legacy 1-line temp files & unknown model tiers:** `mode-gate.js` reads line 1 (`\r?\n`) so legacy 1-line files keep working unchanged. If line 2 is empty/missing and `BREWJUNK_MODEL` has no detectable tier (or `## Suggested Model` is missing), `/build` prints `⚪ Thinking level unknown (recommended: <suggested>)` and proceeds without blocking.
- **In-session `/model` switch when CLI omits `model` from statusline JSON:** When Antigravity CLI pipes `model` fields in statusline JSON, `/model` switches update line 2 live. On CLI builds that omit `model` from statusline JSON, line 2 reflects the launch `BREWJUNK_MODEL`; after switching via `/model`, replying `ok` smoothly overrides the mismatch prompt.
- **Script line endings:** `cli/statusline.ps1` retains CRLF; `cli/statusline.sh`, `cli/profile-helpers.sh`, and `install.sh` retain strict LF; temp state files are parsed with `\r?\n`.
- **Builder 2-strike wall (`Status: BLOCKED`):** Builder stops immediately after 2 failed attempts on the same error, writes `Status: BLOCKED` to `.agent/LAST_RESULT.md`, and stops. The engineer `/clear`s Builder and opens a fresh High tab with `/debug last` (or revises the brief via `/send-job`).
- **Mid-job Builder interruption (`pause` -> `Status: PAUSED`):** Builder records completed/remaining steps to `.agent/LAST_RESULT.md` and stops. The engineer `/clear`s Builder and resumes directly with `/build` or `/build go`.
- **Safe NTFS Junction removal on Windows PowerShell 5.1 & 7:** `Remove-TargetSafely` in `install.ps1` checks `[IO.FileAttributes]::ReparsePoint` and removes junctions via `[IO.Directory]::Delete` so uninstalling/reinstalling never recurses into and wipes the repo's `skills/` or `agents/` folders.
- **Retired legacy skills:** Both installers detect the 10 retired skill names (`architect`, `clear-head-onward`, `code-review`, `create-job`, `diagnosing-bugs`, `handle-git`, `handoff`, `implement`, `review`, `ship`), warn by default, and remove them (along with stray `skills/README.md`) only when `-CleanLegacy` (Windows) or `--clean-legacy` (Linux/macOS) is explicitly passed.

### Active Milestone Scope (Hardened Job Closeout & Guardrails)

1. **Mandatory `/finish-job` closeout (`skills/finish-job/SKILL.md`):** Add a mandatory pre-commit check before `git add` that identifies the completed job from `.agent/NEXT_TASK.md` / `.agent/LAST_RESULT.md`, marks it done with checkbox + strikethrough (`- [x] ~~...~~`, newly finished jobs going forward) in `JOB-SHEET.md` (or `TASKS.md` if present), and stages it with the commit; add a mandatory post-commit cleanup step deleting `.agent/NEXT_TASK.md` right after `git commit` succeeds (keeping `.agent/LAST_RESULT.md`), then pushing; and include both confirmations (`JOB-SHEET.md updated` / `TASKS.md updated`, `.agent/NEXT_TASK.md deleted`) in the Compact Receipt.
2. **Hardened `/build` missing-brief guard (`skills/build/SKILL.md`):** Right after Step 0, if `.agent/NEXT_TASK.md` does not exist, print `[ERROR] No active job found in .agent/NEXT_TASK.md -- run /send-job in Architect first.` and stop immediately.
3. **Agent, workflow & automated contract alignment (`agents/builder/agent.md`, `docs/WORKFLOW.md`, `scripts/verify.js`):** Align Builder agent instructions and `docs/WORKFLOW.md` with the mandatory `- [x] ~~...~~` closeout, `.agent/NEXT_TASK.md` deletion, and receipt confirmations; add Group 1 static contract assertions in `scripts/verify.js` covering `/finish-job` closeout/receipt clauses and `/build`'s exact missing-brief `[ERROR]` + `🟢`/`🟡`/`⚪` check; keep `BUILDER-ERRORS.md` local/untracked; reinstall via `.\install.ps1` and verify via `node scripts/verify.js`.

---

## 5. Explicit Non-Goals

- **Not a software factory:** Never turn `brewjunk-skills` into an autonomous "prompt-to-PR" pipeline that edits, commits, and merges without human engineering judgment and explicit cues.
- **Zero heavy dependencies:** Must remain pure Markdown + built-in Node.js (`assert`, `child_process`, `fs`, `os`, `path`) + PowerShell 5.1+ + POSIX Bash. No npm packages, build bundlers, runtime frameworks, `jq`, or external installer dependencies.
- **No hard-blocking on unknown tiers:** Never block `/build` when an active model tier cannot be detected or `## Suggested Model` is omitted—emit the neutral `⚪` line and proceed.
- **No background daemons or telemetry:** No resident servers, watchers, databases, or network analytics—only ephemeral CLI hooks and status-line invocations.
- **No stack lock-in:** Skills stay language- and framework-agnostic; target project conventions and linters are discovered per repo via `/init-project`.
- **No hijacking vanilla CLI:** Plain `agy` must remain completely untouched with no forced badges, model overrides, or mode gates.
- **No Architect mutation of app code or Git:** Architect never crosses into editing application code, running tests/builds, or mutating Git history.

---

## 6. Verification Standard

Changes to `brewjunk-skills` are considered verified when `node scripts/verify.js` exits `0` with `0` failed checks (covering all applicable checks below across **Windows** and **Linux**):

1. **Skill Frontmatter, Banner & Tone Consistency**
   - Every `skills/<name>/SKILL.md` has valid YAML frontmatter where `name` matches the directory name, `description` is non-empty, `disable-model-invocation: true` is present on all 13 skills, and `argument-hint` is present on every skill that accepts arguments (omitted on `/inspect`). Both `agents/{architect,builder}/agent.md` set `mainAgent: true` and `subagent: false`.
   - Every skill includes `## Step 0: Strict Argument Gate` before any tool instructions, with an exact 50-character ASCII banner (`=` borders and `-`-padded subtitle), `[ERROR]`, and `Usage:`.
   - Static contract assertions verify `skills/finish-job/SKILL.md` enforces the mandatory pre-commit `- [x] ~~...~~` update (`JOB-SHEET.md` / `TASKS.md`), post-commit `.agent/NEXT_TASK.md` deletion, and receipt confirmations (`JOB-SHEET.md updated`, `.agent/NEXT_TASK.md deleted`), and `skills/build/SKILL.md` enforces `[ERROR] No active job found in .agent/NEXT_TASK.md -- run /send-job in Architect first.` plus the `🟢`/`🟡`/`⚪` thinking-level check.
   - All skills, agents, `README.md`, `docs/WORKFLOW.md`, and `docs/explorer.html` stay aligned on the same workflow order, mode names (`[think]`, `[write]`, `[working]`), relay budgets, style, and tone.
2. **Script & Syntax Validation (Modern Standards)**
   - **Node (`cli/statusline.js`, `cli/mode-gate.js`, `scripts/verify.js`):** Passes `node --check` cleanly using only Node built-in modules (`'use strict'`, zero external `require`s).
   - **PowerShell (`install.ps1`, `cli/profile-helpers.ps1`, `cli/statusline.ps1`):** Passes PowerShell parser/AST syntax validation cleanly on Windows PowerShell 5.1+ (no syntax errors; reparse-point-safe junction deletion preserved).
   - **Bash (`install.sh`, `cli/profile-helpers.sh`, `cli/statusline.sh`):** Passes `bash -n` cleanly with LF line endings (`set -euo pipefail` in `install.sh` and `cli/statusline.sh`).
3. **Installer Verification (Windows & Linux)**
   - **Windows (`install.ps1`):** Verified in both `-Mode Junction` and `-Mode Copy` (plus `-CleanLegacy` and `-SkipStatusLine`)—installs all 13 skills, 2 agents, and CLI scripts; merges `settings.json` and `hooks.json` without clobbering existing keys (creating `.bak` backups); preserves existing `MY_STYLE.md`; configures `.agent/` in `~/.gitignore_global`.
   - **Linux (`install.sh`):** Verified in both `symlink` and `copy` modes (plus `--clean-legacy` and `--skip-status-line`)—installs all 13 skills, 2 agents, `statusline.js`, `mode-gate.js`, and executable `statusline.sh`; merges `settings.json` and `hooks.json` via Node with `.bak` backups; preserves existing `MY_STYLE.md`; configures `.agent/` in `~/.gitignore_global`.
4. **Runtime Contract Smoke Checks**
   - **`statusline.js` / `statusline.ps1` (CRLF) / `statusline.sh` (LF):** Produces **0-byte stdout** and **writes no temp file** when `BREWJUNK_ROLE` is unset (even if `BREWJUNK_TAB_ID` / `BREWJUNK_MODEL` are set); writes 2 lines (`<cycle_mode>\n<model>`) to `<tmpdir>/brewjunk-mode-<tabId>.txt` using the JSON priority chain or `BREWJUNK_MODEL` fallback; renders the exact `< ARCHITECT >` (`[think]` / `[write]`) or `< BUILDER >` (`[working]` / `[! switch to working]`) badge when set.
   - **`mode-gate.js`:** Backwards-compatible with both legacy 1-line and new 2-line temp files; returns `{}` (allow) for plain `agy`, `/debug`, non-BrewJunk commands, and valid role+mode combinations; returns `terminationBehavior: "terminate"` with a clear user message for cross-tab or wrong-mode BrewJunk slash commands.
   - **Installer & live check verification:** `.\install.ps1` (Windows) and `node scripts/verify.js` pass with exit `0` and `0` failed checks.
