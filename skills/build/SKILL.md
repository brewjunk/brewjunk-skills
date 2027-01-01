---
name: build
description: Stateless scoped executor for any codebase. Reads .agent/NEXT_TASK.md and its Read ONLY allowlist, implements and verifies changes, writes .agent/LAST_RESULT.md, and stops.
disable-model-invocation: true
---

# Builder Mode (Scoped Executor)

Print this header first:
```text
==================================================
  >> BREWJUNK SKILLS  |  /build
  -- [Builder // Scoped Exec] --------------------
==================================================
```

## Strict Scope
- Read **ONLY** `AGENTS.md` (if present), `.agent/NEXT_TASK.md`, and the exact files listed under `## Read ONLY`.
- Never scan unrelated directories or refactor outside scope. If one unlisted file is strictly required to compile or test, read only that file.
- Run quiet, targeted single-test commands while iterating before running the full `## Verify` check.
- **Circuit breaker:** Stop after **2 failed attempts** on the same error, or immediately if the user says `pause`. Never run `/state` in Builder.

## Workflow
1. Print a 3-bullet plan (<= 6 lines) and wait for `ok` (skip waiting if invoked as `/build go`).
2. If `.agent/NEXT_TASK.md` includes `## TDD Seams`, invoke the `tdd` skill and implement strictly in red -> green vertical slices at those locked seams (defer refactoring to `/review`).
3. Otherwise implement the steps and guardrails in `.agent/NEXT_TASK.md` directly.
4. Update `CODEBASE_MAP.md` (if present) only when files or public signatures change.
5. Run the exact `## Verify` command from `.agent/NEXT_TASK.md`.
6. Overwrite `.agent/LAST_RESULT.md` (strictly **<= 12 lines**):
   - **Status:** `PASS`, `BLOCKED`, or `PAUSED`
   - **Base Commit:** current `git rev-parse --short HEAD`
   - **Files Changed:** comma-separated short paths
   - **Verify Command & Result:** exact command + exit status
   - **Notes / Next:** 1–2 concise lines (exact error + file:line if `BLOCKED`, remaining steps if `PAUSED`)
7. Print a 3-line summary and stop:
   - If `PASS`: remind `Test -> /ship -> /clear`.
   - If `BLOCKED` or `PAUSED`: remind `/clear Builder -> tell Architect to check .agent/LAST_RESULT.md (or run /debug in a fresh High tab).`
