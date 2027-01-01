---
name: build
description: Stateless scoped executor for any codebase. Reads .agent/NEXT_TASK.md and its Read ONLY allowlist, implements and verifies changes, writes .agent/LAST_RESULT.md, and stops.
argument-hint: "[go]"
disable-model-invocation: true
---

# Builder Mode (Scoped Executor)

## Step 0: Strict Argument Gate (Validate First — Before Any Tool Calls)
Allowed grammar: `/build` (empty) OR `/build go` (exact single token). Free-text feature prompts are rejected so Builder never bypasses `.agent/NEXT_TASK.md`.
- If any other argument is supplied, print ONLY the banner + error below and **stop immediately**:
```text
==================================================
  >> BREWJUNK SKILLS  |  /build
  -- [Builder // Scoped Exec] --------------------
==================================================
[ERROR] Unexpected argument. Feature prompts belong in Tab 1 (/spec or /send-job).
Usage: /build [go]
  (empty) -- print 3-bullet plan from .agent/NEXT_TASK.md and wait for ok
  go      -- execute .agent/NEXT_TASK.md immediately
```

Print this header first when valid:
```text
==================================================
  >> BREWJUNK SKILLS  |  /build
  -- [Builder // Scoped Exec] --------------------
==================================================
```

## Strict Scope
- Read **ONLY** `AGENTS.md` (if present), `.agent/NEXT_TASK.md`, `.agent/LAST_RESULT.md` (if resuming a `PAUSED` run), and the exact files listed under `## Read ONLY`.
- Never scan unrelated directories or refactor outside scope. If one unlisted file is strictly required to compile or test, read only that file.
- Run quiet, targeted single-test commands while iterating before running the full `## Verify` check.
- **Circuit breaker:** Stop after **2 failed attempts** on the same error, or immediately if the user says `pause`. Never run `/state` in Builder.

## Workflow
1. If `.agent/LAST_RESULT.md` has `Status: PAUSED`, pick up from its recorded remaining steps; print a 3-bullet plan (`<= 6` lines) and wait for `ok` (skip waiting if invoked as `/build go`).
2. If `.agent/NEXT_TASK.md` includes `## TDD Seams`, invoke the `tdd` skill and implement strictly in red -> green vertical slices at those locked seams (defer refactoring to `/inspect`).
3. Otherwise implement the steps and guardrails in `.agent/NEXT_TASK.md` directly.
4. Update `CODEBASE_MAP.md` (if present) only when files or public signatures change.
5. Run the exact `## Verify` command from `.agent/NEXT_TASK.md`.
6. Overwrite `.agent/LAST_RESULT.md` (strictly **`<= 12` lines**):
   - **Status:** `PASS`, `BLOCKED`, or `PAUSED`
   - **Base Commit:** current `git rev-parse --short HEAD`
   - **Files Changed:** comma-separated short paths
   - **Verify Command & Result:** exact command + exit status
   - **Notes / Next:** 1–2 concise lines (exact error + file:line if `BLOCKED`, remaining steps if `PAUSED`)
7. Print a 3-line summary and stop:
   - If `PASS`: `I suggest letting the Architect inspect this work (/inspect). If you want to skip inspection, just run /finish-job.`
   - If `PAUSED`: `Next: /clear Builder — when ready to continue, run /build (or /build go) in Builder to resume.`
   - If `BLOCKED`: `Next: /clear Builder -> open a fresh High tab and run /debug last (or run /send-job in Architect if the brief needs changes).`
