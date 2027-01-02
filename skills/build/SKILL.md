---
name: build
description: Stateless scoped executor for any codebase. Reads .agent/NEXT_TASK.md and its Read ONLY allowlist, implements and verifies changes, writes .agent/LAST_RESULT.md, and stops.
argument-hint: "[go] [--force] [--no-inspect]"
disable-model-invocation: true
---

# Builder Mode (Scoped Executor)

```text
==================================================
  >> BREWJUNK SKILLS  |  /build
  -- [Builder // Scoped Exec] --------------------
==================================================
```
Print banner first. Args: `[go] [--force] [--no-inspect]` (any order, no duplicates; free-text rejected).
If invalid, print banner + `[ERROR] Unexpected argument. Feature prompts belong in Tab 1 (/spec or /send-job).` + `Usage: /build [go] [--force] [--no-inspect]` and stop.

## Strict Scope
- Read **ONLY** `AGENTS.md` (if present), `.agent/NEXT_TASK.md`, `.agent/LAST_RESULT.md` (if resuming a `PAUSED` run), and the exact files listed under `## Read ONLY`.
- Never scan unrelated directories or refactor outside scope. If one unlisted file is strictly required to compile or test, read only that file.
- Run quiet, targeted single-test commands while iterating before running the full `## Verify` check.
- **Circuit breaker:** Stop after **2 failed attempts** on the same error, or immediately if the user says `pause`. Never run `/state` in Builder.

## Workflow
1. **Missing-brief guard:** Right after printing the banner and before the 3-bullet plan or execution, if `.agent/NEXT_TASK.md` does not exist, print `[ERROR] No active job found in .agent/NEXT_TASK.md -- run /send-job in Architect first.` and stop immediately.
2. If `.agent/LAST_RESULT.md` has `Status: PAUSED` AND its `Job:` matches `.agent/NEXT_TASK.md`, pick up from its recorded remaining steps (ignore a `PAUSED` receipt whose `Job:` mismatches); on a fresh `/build` (not resuming `PAUSED`), delete `.agent/INSPECT_STATE.json` if present to reset the 2-pass counter. Print a 3-bullet plan (`<= 6` lines) and wait for `ok` (skip waiting if invoked with `go`).
3. **Acquire `RUNNING` lock:** After pre-flight checks and **BEFORE** the first edit, overwrite `.agent/LAST_RESULT.md` with `Status: RUNNING`, `Job: #<N>: <title>`, and `Base Commit:` (`git rev-parse --short HEAD`).
4. If `.agent/NEXT_TASK.md` includes `## TDD Seams`, read `~/.gemini/antigravity-cli/brewjunk/refs/tdd.md` and implement strictly in red -> green vertical slices at those locked seams (defer refactoring to `/inspect`).
5. Otherwise implement the steps and guardrails in `.agent/NEXT_TASK.md` directly.
6. Update `CODEBASE_MAP.md` (if present) only when files or public signatures change.
7. Run the exact `## Verify` command from `.agent/NEXT_TASK.md`.
8. **Bounded auto-inspect (unless `--no-inspect`):** After `## Verify` passes, run `node "$HOME/.gemini/antigravity-cli/brewjunk/run-inspect.js"` synchronously and branch on exit code:
   - `0`: record `Inspect: PASS (k/2)` and continue to step 9 (ready for `/finish-job`).
   - `1`: read `.agent/LAST_INSPECT.md`, fix **ONLY** the reported `FIX` findings, re-run `## Verify`, and re-run `run-inspect.js` once.
   - `3`: stop on `CAP`/`STALL` (`2/2` or unchanged hash) and surface `.agent/LAST_INSPECT.md` for human review.
   - `2`: stop on `ERROR` and surface `.agent/LAST_INSPECT.md` for human review.
   - If `--no-inspect` was passed, record `Inspect: skipped (--no-inspect)`.
9. Overwrite `.agent/LAST_RESULT.md` (strictly **`<= 12` lines**):
   - **Status:** `PASS`, `BLOCKED`, or `PAUSED`
   - **Job:** `#<N>: <title>` (exact copy from `.agent/NEXT_TASK.md`)
   - **Base Commit:** current `git rev-parse --short HEAD`
   - **Worktree Hash:** output of `node "$HOME/.gemini/antigravity-cli/brewjunk/worktree-hash.js"`
   - **Files Changed:** comma-separated short paths
   - **Verify Command & Result:** exact command + exit status
   - **Inspect:** `PASS (k/2)`, `CAP (2/2)`, `STALL (1/2)`, `ERROR`, or `skipped (--no-inspect)`
   - **Notes / Next:** 1–2 concise lines (exact error + file:line if `BLOCKED`, remaining steps if `PAUSED`)
10. Print a 3-line summary and stop:
   - If `PASS` & `Inspect: PASS`: `Auto-inspect passed -- run /finish-job when ready (or /inspect in Architect for a manual review).`
   - If `PASS` & `Inspect: CAP`/`STALL`/`ERROR`: `Review .agent/LAST_INSPECT.md before running /finish-job (or run /inspect in Architect).`
   - If `PASS` & `Inspect: skipped`: `Auto-inspect skipped -- run /inspect in Architect or /finish-job when ready.`
   - If `PAUSED`: `Next: /clear Builder — when ready to continue, run /build (or /build go) in Builder to resume.`
   - If `BLOCKED`: `Next: /clear Builder -> open a fresh High tab and run /debug last (or run /send-job in Architect if the brief needs changes).`
