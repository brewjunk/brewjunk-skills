---
name: send-job
description: Sends the next undone ([ ]) job from JOB-SHEET.md (or a specific numbered job like /send-job 132, or an /inspect fix loop) by briefly inspecting relevant live code hunks and writing the concise (< 45-line) .agent/NEXT_TASK.md work order for Builder.
argument-hint: "[job#]"
disable-model-invocation: true
---

# Send Job (Architect — Builder Handoff)

## Step 0: Strict Argument Gate (Validate First — Before Any Tool Calls)
Allowed grammar: `/send-job` (empty) OR `/send-job <job#>` (optional specific job number from `JOB-SHEET.md`, e.g. `/send-job 132`; flags starting with `-` are rejected).
- If an invalid flag or argument is supplied, print ONLY the banner + error below and **stop immediately**:
```text
==================================================
  >> BREWJUNK SKILLS  |  /send-job
  -- [Architect // Handoff] ----------------------
==================================================
[ERROR] Unknown flag or invalid argument.
Usage: /send-job [job#]
  (empty) -- send the next unchecked ([ ]) job from JOB-SHEET.md (or package an /inspect fix)
  <job#>  -- send a specific numbered job from JOB-SHEET.md (e.g., /send-job 132)
```

Print this header first when valid:
```text
==================================================
  >> BREWJUNK SKILLS  |  /send-job
  -- [Architect // Handoff] ----------------------
==================================================
```

## Strict Scope
- **NEVER edit source code, build configs, or run build/test commands.**
- Write **ONLY** `.agent/NEXT_TASK.md` (strictly **`< 45` lines**).
- Works for both numbered jobs from `JOB-SHEET.md` and targeted fix loops from `/inspect`, `/audit`, or `/security`.
- **Token discipline:** Read `JOB-SHEET.md`, `AGENTS.md`, `CODEBASE_MAP.md`, `.agent/RESEARCH.md`, the relevant `SPEC.md` section, and `.agent/LAST_RESULT.md` (when present) first. Inspect live code selectively via `grep` or targeted line ranges — never bulk-read the codebase.

## Workflow (Use in `[write]` Mode)
1. **Pick the target job (or fix loop):**
   - If packaging a fix from `/inspect`, `/audit`, or `/security` (or re-scoping a `BLOCKED` receipt), use those exact findings.
   - Otherwise read `JOB-SHEET.md` and pick the **next unchecked (`[ ]`) numbered job** — or the exact `<job#>` requested (e.g., `/send-job 132`).
2. **Brief live code inspection:** Check only the relevant live code hunks needed to confirm exact file paths, public interfaces, edge cases, and TDD seams before writing the work order.
3. **Write `.agent/NEXT_TASK.md`:** Ensure `.agent/` exists and overwrite `.agent/NEXT_TASK.md` strictly **`< 45` lines** with:
   - `## Job` (exact job number & title from `JOB-SHEET.md`, e.g. `#12: <title>`, or `Fix loop: <source>`)
   - `## Goal` (1–2 lines)
   - `## Suggested Model` (`Low` | `Medium` | `High`)
   - `## Read ONLY` (exact file paths Builder needs — nothing extra)
   - `## Steps` (numbered, concrete, file-anchored)
   - `## Guardrails` (2–4 invariants from `AGENTS.md`, `MY_STYLE.md`, and edge cases)
   - `## Verify` (exact quiet targeted test + full verify command)
   - `## TDD Seams` *(optional — include when behavior logic warrants TDD)*: public seams + 1-line catch/miss + `Invoke /tdd`.
4. Reply with 1 line and stop:
   `Sent .agent/NEXT_TASK.md (#<job#>) -- run /build in Builder.`
