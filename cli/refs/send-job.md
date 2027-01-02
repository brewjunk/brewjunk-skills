# Send Job (Architect — Builder Handoff)

## Strict Scope

- **NEVER edit source code, build configs, or run build/test commands.** (Architect edits `SPEC.md` itself—never delegate `SPEC.md` edits to Builder.)
- Write **ONLY** `.agent/NEXT_TASK.md` (strictly **`< 45` lines**).
- Works for both numbered jobs from `JOB-SHEET.md` and targeted fix loops from `/inspect` or `/audit`.
- **Token discipline:** Read `JOB-SHEET.md`, `AGENTS.md`, `CODEBASE_MAP.md`, `.agent/RESEARCH.md`, the relevant `SPEC.md` section, and `.agent/LAST_RESULT.md` (when present) first; skip re-reading unchanged guides already read in this Architect session. Inspect live code selectively via `grep` or targeted line ranges — never bulk-read the codebase.

## Workflow (Use in `[write]` Mode)

1. **Pick the target job (or fix loop) & safety checks:**
   - If `.agent/NEXT_TASK.md` already exists, **stop and ask** before overwriting unless packaging a fix loop for the same `#<N>`.
   - If `.agent/LAST_RESULT.md` has `Status: BLOCKED`, run `git status --short`; if dirty, **stop and ask** whether to keep partial edits or have the **user** run `git stash -u` before writing a new brief (never run `git stash` as Architect).
   - If packaging a fix from `/inspect` or `/audit` (or re-scoping a `BLOCKED` receipt), use those exact findings and keep the active `#<N>` (never drop `#<N>`).
   - Otherwise read `JOB-SHEET.md` and pick the **next unchecked (`[ ]`) numbered job** — or the exact `<job#>` requested (e.g., `/send-job 132`).
2. **Brief live code inspection:** Check only the relevant live code hunks needed to confirm exact file paths, public interfaces, edge cases, and TDD seams before writing the work order.
3. **Write `.agent/NEXT_TASK.md`:** Ensure `.agent/` exists and overwrite `.agent/NEXT_TASK.md` strictly **`< 45` lines** with:
   - `## Job` (exact `#<N>: <title>`; fix loops append `(fix <k>: inspect|audit|security)`, never drop `#<N>`)
   - `Branch: <name>` _(optional — specify when work requires a non-default branch)_
   - `## Goal` (1–2 lines)
   - `## Suggested Model` (`Low` | `Medium` | `High`)
   - `## Read ONLY` (exact file paths Builder needs — nothing extra)
   - `## Steps` (numbered, concrete, file-anchored)
   - `## Guardrails` (2–4 invariants from `AGENTS.md`, `MY_STYLE.md`, and edge cases)
   - `## Verify` (exact quiet targeted test + full verify command)
   - `## TDD Seams` _(optional — include when behavior logic warrants TDD)_: public seams + 1-line catch/miss + `Invoke /build` (auto-reads `refs/tdd.md`).
4. Reply with 1 line and stop:
   `Sent .agent/NEXT_TASK.md (#<job#>) -- run /build in Builder.`
