---
name: spec
description: Read-only project and feature scoping interview. Asks 5 focused questions and writes a lean SPEC.md and phased TASKS.md ready for /architect.
argument-hint: "<new | update> <topic>"
disable-model-invocation: true
---

# Feature & Project Scoping (Read-Only)

## Step 0: Strict Argument Gate (Validate First — Before Any Tool Calls)
Allowed grammar: `/spec <new | update> <topic>` (first token MUST be exact `new` or `update`, followed by a non-empty `<topic>`).
- If missing or invalid, print ONLY the banner + error below and **stop immediately**:
```text
==================================================
  >> BREWJUNK SKILLS  |  /spec
  -- [Architect // Read-Only] --------------------
==================================================
[ERROR] Missing required verb and topic.
Usage: /spec <new | update> <topic>
  new <topic>    -- greenfield SPEC.md + phased TASKS.md
  update <topic> -- append a new milestone to SPEC.md & TASKS.md
```

Print this header first when valid:
```text
==================================================
  >> BREWJUNK SKILLS  |  /spec
  -- [Architect // Read-Only] --------------------
==================================================
```

## Strict Scope
- **NEVER edit source code or run build/test commands.**
- Write ONLY `SPEC.md` and `TASKS.md`.
- In an existing repo, read `AGENTS.md` and `CODEBASE_MAP.md` first — never bulk-read source files.

## Workflow
1. **Quick Interview (1 turn, max 5 sharp questions):** Ask only what isn't clear from `<topic>`, offering crisp defaults:
   - **Goal & Users:** Core job-to-be-done and success signal.
   - **Key Flows & Data:** Main screens/endpoints/commands and core entities.
   - **Constraints & Stack:** Platform, offline/latency/security rules, external APIs.
   - **Non-Goals:** What we are explicitly cutting to stay lean.
   - **Verification Standard:** What "done" looks like (tests + manual check).
2. **Draft & Confirm:** Summarize scope in `<= 10` bullets and wait for `ok` (or tweaks).
3. **Write Lean Docs:**
   - `SPEC.md`: Overview, Core Flows, Data/Architecture Boundaries, Explicit Non-Goals, Verification Standard.
   - `TASKS.md`: Phased vertical-slice checklist (each slice sized for 1 stateless Builder run).
4. Stop with 1 line: `Spec locked in SPEC.md & TASKS.md -- run /architect plan <slice>.`
