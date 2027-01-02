# Create Jobs (Architect — Job Sheet Generator)

## Strict Scope

- **NEVER edit source code, build configs, or run build/test commands.**
- Write **ONLY** `JOB-SHEET.md` (in `[write]` mode).
- **Token discipline:** Read `SPEC.md`, `.agent/RESEARCH.md` (if present), `AGENTS.md` (if present), `CODEBASE_MAP.md` (if present), and existing `JOB-SHEET.md` (if present). Never auto-read `COMPLETED-JOBS.md` and never bulk-read source files.

## Workflow (Use in `[write]` Mode)

1. **Load spec & context:** Read `SPEC.md` (if missing, tell the user to run `/spec brainstorm` + `/spec write` first and stop). Auto-read `.agent/RESEARCH.md`, `AGENTS.md`, `CODEBASE_MAP.md`, and any existing `JOB-SHEET.md` if present (never auto-read `COMPLETED-JOBS.md`).
2. **Slice into Builder-sized jobs:** Break the spec (or requested `[topic]` milestone) into an ordered vertical-slice checklist where each job fits 1 stateless Builder run (20k–45k tokens) with clear dependencies and testable outcomes.
3. **Write `JOB-SHEET.md`:** Read and increment the `Next Job #:` header in `JOB-SHEET.md` when adding jobs (if absent, fall back to `COMPLETED-JOBS.md` only to seed it from max existing job # + 1). Preserve existing numbers and any remaining `[ ]` entries when updating; keep short titles and 1-line scope notes:
   - `- [ ] 1. <Short title> — <1-line scope & target outcome>`
   - `- [ ] 2. <Short title> — <1-line scope & target outcome>`
4. **Handoff reminder:** End with 1 line:
   `Wrote JOB-SHEET.md (<N> jobs) -- run /send-job (stay in [write], or /clear first).`
