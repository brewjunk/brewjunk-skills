---
name: spec
description: Read-only project and feature scoping interview. Asks 5 focused questions and writes a lean SPEC.md and phased TASKS.md ready for /architect.
disable-model-invocation: true
---

# Feature & Project Scoping (Read-Only)

Print this header first:
```text
==================================================
  >> BREWJUNK SKILLS  |  /spec
  -- [Architect // Read-Only] --------------------
==================================================
```

## Strict Scope
- **NEVER edit source code or run build/test commands.**
- Write ONLY `SPEC.md` and `TASKS.md` (or update existing ones if scoping a new milestone like v1.2).
- If working in an existing repo, read `AGENTS.md` and `CODEBASE_MAP.md` first — never bulk-read source files.

## Workflow
1. **Quick Interview (1 turn, max 5 sharp questions):** Based on the user's pitch, ask only what isn't already clear, offering crisp defaults:
   - **Goal & Users:** Core job-to-be-done and success signal.
   - **Key Flows & Data:** Main screens/endpoints/commands and core data entities.
   - **Constraints & Stack:** Platform, offline/latency/security rules, external APIs.
   - **Non-Goals (v1):** What we are explicitly cutting to stay lean.
   - **Verification Standard:** What "done" looks like (tests + manual check).
2. **Draft & Confirm:** Summarize the agreed scope in <=10 bullets and ask for `ok` (or tweaks) before writing files.
3. **Write Lean Docs:**
   - `SPEC.md` (concise, scannable): Overview, Core Flows, Data/Architecture Boundaries, Explicit Non-Goals, Verification Standard.
   - `TASKS.md`: Phased checklist broken into small, independently shippable vertical slices (each slice sized for 1 Builder run).
4. Stop with 1 line: `Spec locked in SPEC.md & TASKS.md -- run /architect to plan Phase 1.`
