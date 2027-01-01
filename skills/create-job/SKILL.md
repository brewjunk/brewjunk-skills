---
name: create-job
description: Read-only job scoping in Architect [think] mode. Picks the next small job from SPEC.md + TASKS.md, inspects only relevant code hunks, and agrees on edge cases and TDD seams.
argument-hint: "[topic]"
disable-model-invocation: true
---

# Create Job (Architect — Read-Only Scoping)

## Step 0: Strict Argument Gate (Validate First — Before Any Tool Calls)
Allowed grammar: `/create-job` (empty) OR `/create-job <topic>` (optional plain-English topic; flags starting with `-` are rejected).
- If an invalid flag is supplied, print ONLY the banner + error below and **stop immediately**:
```text
==================================================
  >> BREWJUNK SKILLS  |  /create-job
  -- [Architect // Read-Only] --------------------
==================================================
[ERROR] Unknown flag or invalid argument.
Usage: /create-job [topic]
  (empty) -- pick the next unchecked job from TASKS.md
  <topic> -- scope a specific slice or task from SPEC.md / TASKS.md
```

Print this header first when valid:
```text
==================================================
  >> BREWJUNK SKILLS  |  /create-job
  -- [Architect // Read-Only] --------------------
==================================================
```

## Strict Scope
- **NEVER edit source code, build configs, or run build/test commands.**
- Write **zero files** during `/create-job` — stay purely read-only in `[think]` mode.
- Automatically read `.agent/RESEARCH.md` if it exists (skip cleanly if it does not).
- **Token discipline:** Read `AGENTS.md`, `CODEBASE_MAP.md` (if present), `TASKS.md`, the relevant section of `SPEC.md`, and `.agent/LAST_RESULT.md` (if present) first. Inspect code selectively via `grep` or targeted line ranges — never bulk-read the codebase.

## Workflow (Use in `[think]` Mode)
1. **Pick the slice:** If `[topic]` is omitted, select the next unchecked item in `TASKS.md`. Otherwise locate the matching slice in `TASKS.md` and `SPEC.md`.
2. **Selective inspection:** Open only the relevant code hunks needed to confirm exact file paths, public interfaces, and dependencies.
3. **Align with the user:** Discuss scope boundaries, edge cases, trade-offs, and the exact `Read ONLY` file list Builder will need (sized for 1 stateless Builder run, 20k–45k tokens).
4. **Agree on TDD seams (if behavior logic is changing):** Propose public seam(s) with 1 line each on what they catch and what they miss, and confirm with the user.
5. **Handoff reminder:** End with: `When happy, Shift+Tab to [write] and run /send-job.`
