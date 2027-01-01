---
name: send-job
description: Writes the concise (< 45-line) .agent/NEXT_TASK.md work order with strict Read ONLY allowlist for Builder. Works for both new jobs and /inspect fix loops.
disable-model-invocation: true
---

# Send Job (Architect — Builder Handoff)

## Step 0: Strict Argument Gate (Validate First — Before Any Tool Calls)
Allowed grammar: `/send-job` (must be empty — reject any unexpected arguments).
- If any argument is supplied, print ONLY the banner + error below and **stop immediately**:
```text
==================================================
  >> BREWJUNK SKILLS  |  /send-job
  -- [Architect // Handoff] ----------------------
==================================================
[ERROR] Unexpected argument.
Usage: /send-job
  (no arguments) -- write the agreed job or /inspect fix to .agent/NEXT_TASK.md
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
- Works for both brand-new jobs agreed in `/create-job` and targeted fix loops from `/inspect`, `/audit`, or `/security`.

## Workflow (Use in `[write]` Mode)
1. Ensure `.agent/` exists and overwrite `.agent/NEXT_TASK.md` strictly **`< 45` lines** with:
   - `## Goal` (1–2 lines)
   - `## Suggested Model` (`Low` | `Medium` | `High`)
   - `## Read ONLY` (exact file paths Builder needs — nothing extra)
   - `## Steps` (numbered, concrete, file-anchored)
   - `## Guardrails` (2–4 invariants from `AGENTS.md`, `MY_STYLE.md`, and edge cases)
   - `## Verify` (exact quiet targeted test + full verify command)
   - `## TDD Seams` *(optional — include only when confirmed)*: public seams + 1-line catch/miss + `Invoke /tdd`.
2. Reply with 1 line and stop:
   `Sent .agent/NEXT_TASK.md -- run /build in Builder.`
