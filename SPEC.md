# brewjunk-skills — System Specification (v1.1 As-Built)

## 1. Overview

`brewjunk-skills` is a lean, token-disciplined **Dual-CLI Software Engineering System** for **Gemini & Antigravity CLI**.

It is designed as a structured assistant for engineers, idealists, and programmers to reach the software outcomes they want—**not** an autonomous software factory. Every handoff, mode switch, inspection, and Git mutation keeps the human engineer in the loop while preventing context bloat, cross-role drift, and unverified changes.

For tiny, quick fixes (one-line tweaks or fast questions), use plain `agy` directly instead of dual-tab handoff.

### Current System Inventory (As-Built)

| Layer | Repository Paths | Responsibility |
| :--- | :--- | :--- |
| **11 Strict-Syntax Skills** | `skills/<name>/SKILL.md` | Role-scoped slash workflows with uniform 50-char ASCII banners, `disable-model-invocation: true`, and compact fallback argument guards. |
| **9 Lazy-Loaded Refs** | `cli/refs/*.md` (`audit`, `create-jobs`, `init-project`, `inspect`, `send-job`, `spec`, `spike`, `state`, `tdd`) | Detailed Architect workflow templates plus vertical-slice TDD rules (`tdd.md`), installed to `~/.gemini/antigravity-cli/brewjunk/refs/` and read lazily only on invocation. |
| **2 Persistent Agents** | `agents/architect/agent.md`, `agents/builder/agent.md` | Persistent role guardrails for Tab 1 (`Architect`) and Tab 2 (`Builder`). |
| **CLI Runtime Glue** | `cli/statusline.js`, `cli/mode-gate.js`, `cli/tool-gate.js` (`tool-gate-secrets.js`, `tool-gate-shell.js`), `cli/worktree-hash.js`, `cli/profile-helpers.ps1`, `cli/profile-helpers.sh` | Tab launchers (`BREWJUNK_*` incl. `BREWJUNK_MODEL`), live `< ARCHITECT >` / `< BUILDER >` status line badges, 3-line atomic mode+model IPC, deterministic `PreInvocation` mode/arg/tier gate, `PreToolUse` write/shell/secret enforcement, and deterministic worktree hashing. |
| **Installers & Verify** | `install.ps1` (Windows), `install.sh` (Linux/macOS), `scripts/verify.js` | Links or copies skills, agents, `cli/` runtime + `refs/`, global coding style defaults, global `.agent/` gitignore rules, and runs automated 4-group verification. |
| **Templates & Docs** | `MY_STYLE.example.md`, `README.md`, `docs/WORKFLOW.md`, `docs/explorer.html` | Default global coding standards, quick-start reference, daily cheat sheet, and 100% offline monochrome field guide. |

---

## 2. Core Flows

### Architecture & Relay Overview

```mermaid
flowchart LR
    Human["Engineer (Human Cue)"]
    subgraph Tab1["Tab 1: < ARCHITECT > (agy-arch, High)"]
        Think["[think] Read-Only\n/spec brainstorm|update, /inspect, /state resume"]
        Write["[write] Docs & Relay Only\n/init-project, /spike, /spec write, /create-jobs,\n/send-job, /inspect, /state save|resume, /audit"]
        Think <-->|"Shift+Tab"| Write
    end
    subgraph Relay[".agent/ Relay (Globally Gitignored)"]
        Res[".agent/RESEARCH.md (<60 lines)"]
        Next[".agent/NEXT_TASK.md (<45 lines)"]
        Last[".agent/LAST_RESULT.md (<=12 lines)"]
        State[".agent/STATE.md (<40 lines)"]
    end
    subgraph Tab2["Tab 2: < BUILDER > (agy-build, Med/Low)"]
        Work["[working] Stateless Executor\n/build (auto cli/refs/tdd.md), /finish-job -> /clear"]
    end
    Rescue["Rescue Tab (Fresh High agy)\n/debug last | <symptom>"]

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
4. **Job Sheet Breakdown:** In Architect `[write]`, run `/create-jobs [topic]` to break `SPEC.md` into an ordered, numbered Builder-sized active checklist (`[ ]`) with a monotonic `Next Job #:` counter in `JOB-SHEET.md`.
5. **Work Order Handoff:** In Architect `[write]`, run `/send-job [job#]` to inspect only live relevant code hunks and write a concise `< 45`-line work order to `.agent/NEXT_TASK.md`.
6. **Scoped Build:** In Builder `[working]`, run `/build` (prints a 3-bullet plan and waits for confirmation) or `/build go` (executes immediately; pass `--force` to override a lower-tier model mismatch). `mode-gate.js` deterministically validates arguments and compares active tier against `## Suggested Model` before model invocation. Right after printing the banner, `/build` checks that `.agent/NEXT_TASK.md` exists (failing fast with `[ERROR] No active job found in .agent/NEXT_TASK.md -- run /send-job in Architect first.`), acquires the `Status: RUNNING` lock in `.agent/LAST_RESULT.md` before the first edit, auto-reads `~/.gemini/antigravity-cli/brewjunk/refs/tdd.md` when `## TDD Seams` is present, runs `## Verify`, writes a `<= 12`-line receipt with `Base Commit:` and `Worktree Hash:` (from `cli/worktree-hash.js`) to `.agent/LAST_RESULT.md`, and stops.
7. **Pre-Commit Inspection (optional, recommended):** In Architect (`[think]` or `[write]`), run `/inspect` for a blind 2-axis review (Standards first, then Spec) of Builder's uncommitted work and `.agent/LAST_RESULT.md`. Any required fixes loop back through `/send-job` -> `/build go` -> `/inspect`.
8. **Human-Cued Finish & Clear:** In Builder `[working]`, run `/finish-job [check | release]` to inspect diffs for secrets, verify (reusing a fresh `PASS` receipt **only** when `Job:`, `Base Commit:`, and live `worktree-hash.js` match), archive the completed job pre-commit by removing its block from `JOB-SHEET.md` and appending `- [x] #<N> (<YYYY-MM-DD>): <title>` to `COMPLETED-JOBS.md` (keeping `Next Job #:` accurate; `TASKS.md` fallback), stage and commit with Conventional Commits, delete `.agent/NEXT_TASK.md` right after `git commit` succeeds (empty/`release` mode only, keeping `.agent/LAST_RESULT.md`), push, and confirm closeout in the Compact Receipt. Always `/clear` Builder afterward.
9. **Architect Reset & Milestone Gates:**
   - Near ~140k tokens (from any stage, including brainstorming): switch Architect to `[write]` -> `/state save` -> `/clear` -> `/state resume` (in `[write]` or `[think]`).
   - At milestone checkpoints in Architect `[write]`: run `/audit [dupes | lint | style | security]` (writes `.agent/AUDIT_REPORT.md` and/or `.agent/SECURITY_AUDIT.md`).

### Live Mode Tracking, `PreInvocation` Mode Gate & `PreToolUse` Enforcement Flow

1. A tab launcher (`agy-arch` or `agy-build` from `cli/profile-helpers.ps1` or `cli/profile-helpers.sh`) sweeps stale `> 24h` temp mode files, sets `BREWJUNK_ROLE` (`ARCHITECT` or `BUILDER`), generates a unique `BREWJUNK_TAB_ID`, sets `BREWJUNK_INIT_MODE` (`plan` or `accept-edits`), sets `BREWJUNK_MODEL` (capturing `--model`/`-m` or defaulting to `gemini-4-neon-high` / `gemini-helium-medium`), sets the terminal title, and launches `agy` with `--agent=architect` or `--agent=builder` (unless overridden).
2. On status updates, the CLI pipes JSON (`cycle_mode`, `cwd`, and model/thinking fields when provided) into `cli/statusline.js` (the sole cross-platform renderer; legacy shell statusline fallbacks are retired). It extracts active model and `thinking_level` (falling back to `BREWJUNK_MODEL`), atomically writes 3 LF-delimited lines (`<cycle_mode>\n<model>\n<thinkingLevel>`) via temp-file rename (with Windows `EPERM`/`EACCES` retry) to `<tmpdir>/brewjunk-mode-<tabId>.txt`, and prints the ANSI role + mode + folder badge.
3. On user slash-command turns (`invocationNum === 0`), `cli/mode-gate.js` (`brewjunk-mode-gate` `PreInvocation` hook) reads line 1 of the temp file (compatible with 1-, 2-, and 3-line files; fails open if mode is unknown), enforces the role/mode matrix (allowing `/inspect` in `[think]` or `[write]`), deterministically validates command arguments, and checks `/build` model tier (`ev.modelName` first, then temp lines 2–3 and `BREWJUNK_MODEL`; blocks only when active tier < suggested tier unless `--force` is passed).
4. Before every `write_file`, `edit_file`, or `run_command` call, `cli/tool-gate.js` (`brewjunk-tool-gate` `PreToolUse` hook, assisted by `cli/tool-gate-secrets.js` and `cli/tool-gate-shell.js`) resolves workspace paths via `ev.cwd` and enforces:
   - **Architect `[think]`:** denies all repo writes and mutating shell commands.
   - **Architect `[write]`:** allows writes only to `.agent/*` and approved root docs (`SPEC.md`, `JOB-SHEET.md`, `COMPLETED-JOBS.md`, `TASKS.md`, `AGENTS.md`, `GEMINI.md`, `CODEBASE_MAP.md`, `.jscpd.json`); denies Git mutators (`add`, `commit`, `push`, `reset`, etc.) and file-mutating shell commands.
   - **Builder:** denies writes to `SPEC.md` and `.agent/STATE.md`, blocks unsafe Git flags (e.g., force-push / blind staging hazards), and scans staged diffs for leaked secrets before commit.
5. On tab exit, the launcher clears all `BREWJUNK_*` environment variables, deletes its temp mode file, and restores the prior window title.

---

## 3. Data & Architecture Boundaries

### Role & Tab Isolation

- **Architect (`agents/architect/agent.md`):**
  - Strictly **read-only on application source code and Git** (enforced both by instructions and `cli/tool-gate.js`).
  - Allowed writes (in `[write]` mode only): `SPEC.md`, `JOB-SHEET.md`, `COMPLETED-JOBS.md`, `TASKS.md`, `.agent/RESEARCH.md`, `.agent/NEXT_TASK.md`, `.agent/STATE.md`, `.agent/AUDIT_REPORT.md`, `.agent/SECURITY_AUDIT.md`, and project bootstrap guides (`AGENTS.md`, `GEMINI.md`, `CODEBASE_MAP.md`, `.jscpd.json`).
  - Context loading order: `AGENTS.md`, `CODEBASE_MAP.md`, `.agent/RESEARCH.md`, relevant `SPEC.md` section, `JOB-SHEET.md`, and `.agent/LAST_RESULT.md` first; inspect source code selectively via `git diff --stat`, search, or targeted line ranges.
- **Builder (`agents/builder/agent.md`):**
  - Stateless scoped executor in `[working]` mode owning `/build` (auto-reading `cli/refs/tdd.md` when `## TDD Seams` exists) and `/finish-job`.
  - Read allowlist: reads **only** `AGENTS.md` (if present), `.agent/NEXT_TASK.md`, `.agent/LAST_RESULT.md` (when resuming `Status: PAUSED`), and the exact files under `## Read ONLY`. Never scans unrelated directories or edits `SPEC.md` / `.agent/STATE.md`.
  - Never runs `/state`; always `/clear`s after every job (`PASS` + `/finish-job`, `BLOCKED`, or `PAUSED`).
- **Plain `agy` Isolation:**
  - When `BREWJUNK_ROLE` is unset (or neither `ARCHITECT` nor `BUILDER`), `statusline.js` exits silently with code `0`, **0-byte stdout**, and **no temp file written**, `mode-gate.js` returns `{}` (allow), and `tool-gate.js` returns `{"decision":"allow"}`.
  - Global hooks run a lightweight ~95 ms Node no-op check on plain `agy` while leaving vanilla `agy` behavior completely untouched.

### Temp State File & Thinking-Tier Contract

- **File path:** `<tmpdir>/brewjunk-mode-<BREWJUNK_TAB_ID>.txt` (`%TEMP%` on Windows, `${TMPDIR:-/tmp}` on Linux/macOS).
- **3-line atomic plain-text format (LF-delimited):**
  - Line 1: `<cycle_mode>` (`plan`, `default`, `accept-edits`, `auto`, etc.).
  - Line 2: `<model>` (trimmed model string, fallback `BREWJUNK_MODEL`, or empty).
  - Line 3: `<thinkingLevel>` (trimmed `thinking_level` when provided, or empty).
- **Model & tier resolution:** `mode-gate.js` prefers live `ev.modelName`, falling back to lines 2–3 of the temp file and `BREWJUNK_MODEL`; case-insensitive normalization maps `xhigh`/`high` -> `High`, `medium` -> `Medium`, `low`/`lite` -> `Low`, otherwise unknown (`0`, never hard-blocking).

### Role & Mode Enforcement Matrix (`cli/mode-gate.js`)

| Role | CLI `cycle_mode` | Display Mode | Allowed Slash Commands |
| :--- | :--- | :--- | :--- |
| `ARCHITECT` | `plan` | `[think]` | `/spec brainstorm`, `/spec update`, `/inspect`, `/state resume` |
| `ARCHITECT` | `default`, `accept-edits`, `auto` | `[write]` | `/init-project`, `/spike`, `/spec write`, `/create-jobs`, `/send-job`, `/inspect`, `/state save`, `/state resume`, `/audit` |
| `BUILDER` | `accept-edits`, `auto` | `[working]` | `/build`, `/finish-job` |
| Any / Vanilla | Any | Any | `/debug`, non-BrewJunk commands |

*(In Builder, any `cycle_mode` outside `accept-edits`/`auto` renders `[! switch to working]` on the status line and is blocked by `mode-gate.js`.)*

### `.agent/` Relay & Job Archive Contracts

All relay files live under `.agent/` and are globally gitignored via `~/.gitignore_global` or `~/.config/git/ignore`:

- `.agent/RESEARCH.md` — `< 60` lines (pre-planning spike brief; auto-read by `/spec`, `/create-jobs`, `/send-job`).
- `.agent/NEXT_TASK.md` — `< 45` lines (`Job`, `Goal`, `Suggested Model`, `Read ONLY`, `Steps`, `Guardrails`, `Verify`, optional `TDD Seams`).
- `.agent/LAST_RESULT.md` — `<= 12` lines (Builder receipt: `RUNNING`, `PASS`, `BLOCKED`, or `PAUSED`, plus `Job:`, `Base Commit:`, `Worktree Hash:`).
- `.agent/STATE.md` — `< 40` lines (Architect-only session checkpoint across `/clear`).
- `.agent/AUDIT_REPORT.md` — tiered zero-token hygiene findings from `/audit`.
- `.agent/SECURITY_AUDIT.md` — severity-ranked redacted findings from `/audit security`.

Job tracking & archive contract:
- `JOB-SHEET.md` holds only active `[ ]` jobs plus a monotonic `Next Job #:` header counter.
- `COMPLETED-JOBS.md` stores archived `- [x] #<N> (<YYYY-MM-DD>): <title>` lines appended by `/finish-job` pre-commit; **never auto-read by any agent or skill unless the user explicitly asks**.

### Uniform Skill Contract & Lazy-Ref Architecture

All 11 skills in `skills/<name>/SKILL.md` share one strict contract:

- **Frontmatter & Zero Ambient Overhead:** YAML header with `name` (matching folder name), concise `description`, `argument-hint` (omitted on `/inspect`), and `disable-model-invocation: true` on all 11 skills so ambient `<skills>` prompt overhead stays at 0 tokens.
- **Lazy-Loaded `cli/refs/` Design:** Because Antigravity CLI loads a skill's `SKILL.md` body upon invocation, Architect's 8 multi-step skills (`audit`, `create-jobs`, `init-project`, `inspect`, `send-job`, `spec`, `spike`, `state`) keep `SKILL.md` as a minimal stub pointing to `~/.gemini/antigravity-cli/brewjunk/refs/<name>.md`, and `/build` reads `~/.gemini/antigravity-cli/brewjunk/refs/tdd.md` only when `## TDD Seams` exists.
- **Canonical Banner & Fallback Guard:** 50-character ASCII box (`=` borders, `  >> BREWJUNK SKILLS  |  /<name>`, `-`-padded subtitle) followed by a compact fallback arg guard (`Print banner first. Args: ...`, `[ERROR]`, `Usage:`), backing up `mode-gate.js`'s deterministic `PreInvocation` arg validation.
- **Consistent Voice:** Direct, terse, engineer-first instructions with explicit boundaries and zero boilerplate filler.

### Install Destinations & Config Ownership

| Asset | Destination | Install Behavior |
| :--- | :--- | :--- |
| Skills (11) | `~/.gemini/skills/<name>` | Windows: NTFS Junction (default) or Copy (`-Mode Copy`). Linux/macOS: Symlink (default) or Copy (`copy`). Unmanaged colliding real dirs are backed up to `<name>.bak-<YYYYMMDD-HHMMSS>`; copied dirs carry `.brewjunk-managed`. |
| Agents (2) | `~/.gemini/config/agents/<name>` | Same link/copy mode and unmanaged-dir backup behavior as skills. |
| CLI runtime & `refs/` | `~/.gemini/antigravity-cli/brewjunk/` | Links (`Junction`/`symlink`) or copies `cli/` (`statusline.js`, `mode-gate.js`, `tool-gate.js`, `tool-gate-secrets.js`, `tool-gate-shell.js`, `worktree-hash.js`, `profile-helpers.{ps1,sh}`, and `refs/`). |
| CLI settings & hooks | `~/.gemini/antigravity-cli/settings.json`, `~/.gemini/config/hooks.json` | Preserves existing keys, creates immutable `.bak` backups (never overwrites an existing `.bak`), preserves non-BrewJunk `statusLine` in `statusLine.previous`, writes UTF-8 no BOM, and configures `statusLine`, `brewjunk-mode-gate` (`PreInvocation`), and `brewjunk-tool-gate` (`PreToolUse`) unless `-SkipStatusLine` / `--skip-status-line`. |
| Coding style defaults | `~/.gemini/MY_STYLE.md` | Created from `MY_STYLE.example.md` only if missing; existing user file is always preserved. Windows also migrates legacy `~/.gemini/skills/MY_STYLE.md`. |
| Global gitignore | `~/.gitignore_global` or `~/.config/git/ignore` | Ensures `.agent/` is present; honors existing `core.excludesfile` or existing `~/.config/git/ignore` without clobbering `core.excludesfile`. |
| Shell profile wiring | PowerShell `$PROFILE` / `~/.bashrc` / `~/.zshrc` | Preserves `$PROFILE` BOM/encoding (incl. UTF-16 LE/BE); updates existing `profile-helpers.{ps1,sh}` lines if the repo moved. |

---

## 4. Edge Cases & Known Current Boundaries

- **Wrong tab, wrong `Shift+Tab` mode, bad args, or under-tiered `/build`:** `mode-gate.js` terminates cleanly before model execution with an actionable message (`Shift+Tab`, switch tabs, `Usage:`, or `/model` / `--force`). `/debug` and non-BrewJunk commands always pass through.
- **Unauthorized writes or mutating commands:** `tool-gate.js` blocks cross-role writes (e.g., Builder editing `SPEC.md` or Architect editing app code) and staged secret leaks before the tool executes.
- **Missing temp mode file or malformed stdin JSON:** `statusline.js` silently ignores parse/rename failures so the prompt never breaks; `mode-gate.js` fails open when mode is unknown or stdin is unreadable; `tool-gate.js` returns `{"decision":"allow"}` for vanilla `agy` and malformed stdin.
- **Legacy 1-line & 2-line temp files:** `mode-gate.js` splits on `\r?\n` and remains backwards-compatible with 1-, 2-, and 3-line temp files.
- **Script line endings:** `install.ps1` and `cli/profile-helpers.ps1` retain CRLF; `install.sh`, `cli/profile-helpers.sh`, `cli/*.js`, and `scripts/verify.js` retain strict LF.
- **Builder 2-strike wall (`Status: BLOCKED`) & mid-job `pause` (`Status: PAUSED`):** Builder writes `<= 12` lines to `.agent/LAST_RESULT.md` and stops. On `BLOCKED`, `/clear` Builder and open a fresh High tab with `/debug last` (or re-scope via `/send-job`). On `PAUSED`, `/clear` Builder and resume directly with `/build` or `/build go` (matching `Job:` required).
- **Safe NTFS Junction & dangling-reparse removal on Windows:** `Remove-TargetSafely` uses `Get-Item -LiteralPath ... -Force` + `[IO.FileAttributes]::ReparsePoint` and `[IO.Directory]::Delete` so live or dangling junctions are removed cleanly without recursing into repo folders.
- **Retired legacy skills:** Both installers detect retired skill names (including `security` and `tdd`), warn by default, and remove them (along with stray `skills/README.md`) only when `-CleanLegacy` / `--clean-legacy` is explicitly passed.

---

## 5. Explicit Non-Goals

- **Not a software factory:** Never turn `brewjunk-skills` into an autonomous "prompt-to-PR" pipeline that edits, commits, and merges without human engineering judgment and explicit cues.
- **Zero heavy dependencies:** Pure Markdown + built-in Node.js (`node:` built-ins only) + PowerShell 5.1+ + POSIX Bash. No npm runtime packages, bundlers, `jq`, or external installer dependencies.
- **No hard-blocking on unknown tiers:** Never block `/build` when active or suggested model tier cannot be determined.
- **No background daemons or telemetry:** No resident servers, watchers, databases, or network analytics—only ephemeral CLI hooks and status-line invocations.
- **No stack lock-in:** Skills stay language- and framework-agnostic; target project conventions and linters are discovered per repo via `/init-project`.
- **No altering vanilla CLI behavior:** Plain `agy` remains functionally untouched (only a lightweight ~95 ms no-op hook check runs when global hooks are installed).
- **No Architect mutation of app code or Git:** Architect never crosses into editing application code, running tests/builds, or mutating Git history.

---

## 6. Verification Standard

Changes to `brewjunk-skills` are considered verified when `node scripts/verify.js` exits `0` with `0` failed checks (covering all 4 groups across **Windows** and **Linux/macOS**):

1. **Group 1 — Skill, Agent & Ref Contracts:** All 11 `skills/<name>/SKILL.md` have valid YAML frontmatter (`name` matches directory, non-empty `description`, `disable-model-invocation: true`, `argument-hint` on all except `/inspect`), exact 50-char ASCII banners, compact fallback arg guards, and valid `cli/refs/` targets; both `agents/{architect,builder}/agent.md` set `mainAgent: true` and `subagent: false`; `/build` and `/finish-job` enforce missing-brief, `RUNNING` lock, `Worktree Hash:`, `COMPLETED-JOBS.md` archiving, and post-commit `.agent/NEXT_TASK.md` deletion.
2. **Group 2 — Script Syntax & Line Endings:** All `cli/*.js` and `scripts/verify.js` pass `node --check` using only `node:` built-ins and strict LF; `install.ps1` and `cli/profile-helpers.ps1` pass PowerShell 5.1+ AST parsing; `install.sh` and `cli/profile-helpers.sh` pass `bash -n` with strict LF; `biome check cli/ scripts/` passes cleanly.
3. **Group 3 — Runtime Contracts (`statusline.js`, `mode-gate.js`, `tool-gate.js`, `worktree-hash.js`):** Plain `agy` produces 0-byte stdout / no temp file (`statusline.js`), `{}` (`mode-gate.js`), and `{"decision":"allow"}` (`tool-gate.js`); `statusline.js` atomically writes 3 lines; `mode-gate.js` enforces the 11-skill role/mode/arg/tier matrix (including `/inspect` in `[think]`/`[write]`, fail-open unknown mode, `--force` override); `tool-gate.js` enforces Architect `[think]`/`[write]` boundaries, Git/shell blocks, Builder `SPEC.md`/`.agent/STATE.md` protection, and staged secret scanning; `worktree-hash.js` produces deterministic hashes across edits.
4. **Group 4 — Hardened Installer Verification (Windows & Bash):** Isolated temp-home smoke tests cover `install.ps1` (`-Mode Junction`/`Copy`, `-CleanLegacy`, `-SkipStatusLine`) and `install.sh` (`symlink`/`copy`, `--clean-legacy`, `--skip-status-line`), including dangling-junction reinstall survival, unmanaged colliding dir `.bak-*` backup + `.brewjunk-managed` marker, immutable `.bak`, `statusLine.previous` preservation, `~/.config/git/ignore` handling, UTF-16 `$PROFILE` preservation, and moved-repo rc updates.
