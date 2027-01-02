# BrewJunk v1.1 Daily Workflow Cheat Sheet

## Two-Tab Setup & `Shift+Tab` Safety Switch

| Role | Launcher & Mode | Model Tier | Commands Run Here | Reset Rule |
| :--- | :--- | :--- | :--- | :--- |
| **Tab 1 — Architect** | `agy-arch in [think] mode` *(read-only)*<br>`agy-arch in [write] mode` *(Shift+Tab to save)* | **High** (`gemini-4-neon-high`) | **In `[think]` mode:** `/spec brainstorm`, `/spec update`, `/inspect`, `/state resume`<br>**In `[write]` mode:** `/spike`, `/spec write`, `/create-jobs`, `/send-job`, `/inspect`, `/state save`, `/state resume`, `/init-project`, `/audit` | Anytime Architect approaches ~140k tokens (even mid-brainstorm), switch `agy-arch` to `[write]`, run `/state save` -> `/clear`, then `/state resume` in `[write]` or `[think]`. |
| **Tab 2 — Builder** | `agy-build in [working] mode` | **Med / Low** (`gemini-helium-medium`) | `/build [go] [--force] [--no-inspect]` *(auto-reads `cli/refs/tdd.md` when `## TDD Seams` exists; runs bounded 2-pass auto-inspect)*, `/finish-job` | **Always `/clear` after every job** (`PASS` -> `/finish-job` -> `/clear`, or review `.agent/LAST_INSPECT.md` / optional `/inspect` first; `BLOCKED`/`PAUSED` -> `/clear`). |
| **Rescue Tab** | `agy` *(fresh tab)* | **High** | `/debug last` or `/debug <symptom>` | Open fresh on hard bugs or Builder 2-strike walls; `/clear` once fixed. |

> **When to use plain `agy`:** For tiny, quick fixes (one-line edits, fast questions), just run plain `agy` directly—skip dual-tab handoff overhead. Global hooks still run a lightweight ~95 ms Node no-op check on plain `agy`, leaving behavior completely untouched.
>
> **Why `Shift+Tab`?** Treat `Shift+Tab` in `agy-arch` like a physical safety switch: `[think]` mode guarantees zero accidental file writes while thinking and inspecting; switching to `[write]` mode lets Architect save `.agent/RESEARCH.md`, `SPEC.md`, `JOB-SHEET.md`, `.agent/NEXT_TASK.md`, or `.agent/STATE.md` cleanly without generating extra plan files. Because `agy-arch` sets `BREWJUNK_ROLE=ARCHITECT`, your statusline badge stays locked to `< ARCHITECT >` while the mode bracket updates live. Plain `agy` stays untouched (no BrewJunk badge or mode gate side effects), while `agy-arch` and `agy-build` opt into the locked roles and `PreToolUse` enforcement.
>
> **Mode mapping:** Architect maps `plan` -> `[think]` and `default`/`accept-edits`/`auto` -> `[write]`; Builder maps `accept-edits`/`auto` -> `[working]` (so you never need to press `Shift+Tab` in `agy-build`).
>
> **Per-tab default models:** `agy-arch` launches with `gemini-4-neon-high` (Gemini Neon High) and `agy-build` launches with `gemini-helium-medium` (Gemini Helium Medium). Pass `--model` (or `-m`) to either launcher anytime to override on the fly. On Windows dot-source `cli/profile-helpers.ps1`; on Linux/macOS source `cli/profile-helpers.sh`.

## The `.agent/` Relay Folder (Globally Gitignored)

- `.agent/RESEARCH.md` (`< 60` lines): Optional pre-planning research brief from `/spike` (auto-read by `/spec`, `/create-jobs`, and `/send-job`).
- `.agent/NEXT_TASK.md` (`< 45` lines): Architect -> Builder work order + strict `Read ONLY` allowlist.
- `.agent/LAST_RESULT.md` (`<= 12` lines): Builder -> Architect status receipt (`RUNNING`, `PASS`, `BLOCKED`, `PAUSED`, plus `Job:`, `Base Commit:`, `Worktree Hash:`, `Inspect:`).
- `.agent/LAST_INSPECT.md`: Latest bounded auto-inspect report (`Status: PASS|FIX|CAP|STALL|ERROR`, `Job:`, `Base Commit:`, `Worktree Hash:`, attempt count, token usage, numbered findings).
- `.agent/INSPECT_STATE.json`: Deterministic 2-pass counter (`{ job, baseCommit, attempts, lastHash }`; reset on fresh `/build` and deleted post-commit by `/finish-job`).
- `.agent/STATE.md` (`< 40` lines): Architect-only session checkpoint across `/clear`.
- `.agent/AUDIT_REPORT.md`: Tiered zero-token hygiene findings from `/audit`.
- `.agent/SECURITY_AUDIT.md`: Severity-ranked redacted findings from `/audit security`.

## Daily Workflow Loop

1. **Bootstrap once** *(run `agy-arch in [write] mode`)*:
   Run `/init-project`.
2. **Optional Research Spike** *(run `agy-arch in [write] mode`)*:
   Run `/spike <topic or question>` to verify live versions, API limits, and trade-offs into `.agent/RESEARCH.md`, then run `/clear` to flush search noise.
3. **Spec Workshop** *(start `agy-arch in [think] mode`)*:
   Run `/spec brainstorm <topic>` (or `/spec update <topic>` — auto-reads `.agent/RESEARCH.md` if present) and chat freely across turns. When ready, press `Shift+Tab` to switch `agy-arch in [write] mode` and run `/spec write` to lock `SPEC.md`.
4. **Create Job Sheet** *(stay in `agy-arch in [write] mode`, or after `/clear`)*:
   Run `/create-jobs` to break `SPEC.md` into a clearly numbered Builder-sized checklist (`1`, `2`, `3`, …) with `Next Job #:` in `JOB-SHEET.md` (`[ ]`).
5. **Send Job** *(in `agy-arch in [write] mode`)*:
   Run `/send-job` to send the next undone (`[ ]`) job from `JOB-SHEET.md` (or `/send-job <job#>` such as `/send-job 132` for a specific numbered job), briefly inspect only live relevant code hunks, and write the `< 45`-line `.agent/NEXT_TASK.md` work order.
6. **Build & Bounded Auto-Inspect** *(run `agy-build in [working] mode`)*:
   Run `/build` (or `/build go`; add `--force` to override a lower-tier model mismatch, or `--no-inspect` to skip auto-inspection). `cli/mode-gate.js` checks role, mode, args, and `Suggested Model` vs. active tier before execution. On a fresh run (not resuming `PAUSED`), Builder deletes `.agent/INSPECT_STATE.json` to reset the 2-pass counter, checks for an active `.agent/NEXT_TASK.md` (missing-brief guard), auto-reads `~/.gemini/antigravity-cli/brewjunk/refs/tdd.md` when `## TDD Seams` exists, implements, and runs `## Verify`. Unless `--no-inspect` is passed, Builder runs `cli/run-inspect.js` (default `claude-opus-5-5-medium`) and branches on exit code:
   - `0` (`PASS`): records `Inspect: PASS (k/2)` and is ready for `/finish-job`.
   - `1` (`FIX`, pass 1): reads `.agent/LAST_INSPECT.md`, fixes **only** reported `FIX` findings, re-runs `## Verify`, and re-runs `run-inspect.js` once.
   - `3` (`CAP`/`STALL`) or `2` (`ERROR`): stops and points to `.agent/LAST_INSPECT.md` for human review before `/finish-job`.
   Builder writes `.agent/LAST_RESULT.md` with `Worktree Hash:` and `Inspect:` and stops.
7. **Manual Pre-Commit Inspect** *(optional, in `agy-arch in [think]` or `[write]` mode)*:
   Run `/inspect` for a manual blind 2-axis review (Standards first, then Spec) of Builder's uncommitted changes and `.agent/LAST_RESULT.md` — recommended after `--no-inspect`, `CAP`/`STALL`/`ERROR`, or when you want a second opinion.
   - **If issues found:** Ensure `agy-arch` is in `[write]` mode, run `/send-job`, run `/build go` in Builder, and re-run `/inspect`.
8. **Finish & Clear** *(in `agy-build in [working] mode`)*:
   Run `/finish-job` (reuses Builder's fresh `PASS` receipt if `Job:`, `Base Commit:`, and live worktree hash match; checks matching `.agent/LAST_INSPECT.md` and stops to ask if `FIX`/`ERROR` or open `CAP`/`STALL` findings remain; removes the completed job block from `JOB-SHEET.md`, appends `- [x] #<N> (<YYYY-MM-DD>): <title>` to `COMPLETED-JOBS.md` — archive-only, never auto-read unless requested — keeping `Next Job #:` accurate, commits with Conventional Commits, deletes `.agent/NEXT_TASK.md` and `.agent/INSPECT_STATE.json` post-commit while keeping `.agent/LAST_RESULT.md` and `.agent/LAST_INSPECT.md`, pushes, and confirms closeout in the receipt), then run `/clear` in Builder.
9. **Reset Architect Anytime (~140k tokens) & Milestone Gates**:
   - From **any** Architect stage (including long `/spec brainstorm` sessions), switch `agy-arch` to `[write]` mode -> `/state save` -> `/clear` -> `/state resume` (in `[write]` or `[think]` mode).
   - Stay in `agy-arch in [write] mode` for `/audit [dupes | lint | style | security]` at milestone checkpoints (writes `.agent/AUDIT_REPORT.md` / `.agent/SECURITY_AUDIT.md`).

## Escape Hatches

- **Builder fails twice on the same error:** Stops and writes `Status: BLOCKED`. Run `/clear` in Builder, then open a fresh High tab and run `/debug last` (or run `/send-job` in `agy-arch in [write] mode` if the brief itself needed adjustment).
- **Need to stop mid-job in Builder:** Type `pause`. Builder writes `Status: PAUSED` + remaining steps to `.agent/LAST_RESULT.md` -> run `/clear` in Builder -> whenever ready, run `/build` (or `/build go`) directly in Builder to resume cleanly.
