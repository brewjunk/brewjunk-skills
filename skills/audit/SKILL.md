---
name: audit
description: Token-efficient, read-only codebase hygiene audit. Runs zero-token static scanners first to find dead code, duplication, bloat, and style drift, then writes .agent/AUDIT_REPORT.md.
disable-model-invocation: true
---

# Codebase Efficiency & De-Slop Audit (Read-Only)

Print this header first:
```text
==================================================
  >> BREWJUNK SKILLS  |  /audit
  -- [Architect // Zero-Token] -------------------
==================================================
```

## Strict Scope
- **NEVER edit source files directly.** Write a prioritized report to `.agent/AUDIT_REPORT.md` and wait for the user to choose which tier/items to pack into `.agent/NEXT_TASK.md`.
- **Token discipline:** NEVER bulk-read the codebase. Run zero-token static tools first and open ONLY flagged file:line hunks.

## Workflow
1. **Load standards (tiny read):** Read `AGENTS.md`, `CODEBASE_MAP.md` (if present), and `~/.gemini/MY_STYLE.md` (if present).
2. **Run zero-token triage** (prefer exact static audit commands in `AGENTS.md`; skip unavailable tools cleanly):
   - **Duplicates / complexity:** Run `jscpd .` (honoring `.jscpd.json` if present; otherwise `jscpd . --min-lines 8 --min-tokens 50 --reporters ai`).
   - **Oversized files:** List top 10 source files by line count (excluding build/vendor/generated dirs).
   - **Native lint / dead code:** Run stack tool from `AGENTS.md` (e.g., `lintDebug`, `detekt`, `ruff`, `vulture`, `biome`, `knip`, `clippy`, `staticcheck`).
   - **Targeted bloat grep:** Scan for `TODO`/`FIXME`, large commented-out blocks, single-use wrappers, and duplicate helper names across `CODEBASE_MAP.md`.
3. **Selective verification:** Open ONLY the top flagged hunks to filter false positives (ignore framework entry points, `@Preview`, serialization DTOs, ORM/reflection hooks).
4. **Write `.agent/AUDIT_REPORT.md`** (max 15 findings total, exact `file:line`, 1–2 lines each):
   - **Tier 1 — Safe Deletions:** Dead code, unused helpers/imports/resources, commented-out blocks.
   - **Tier 2 — High-Value Deduplication:** Duplicated logic/UI worth unifying into one helper.
   - **Tier 3 — Style & Readability:** Violations of `MY_STYLE.md` or bloated files mixing concerns.
   - **Skip List:** Tempting refactors *not* worth the churn right now.
5. Print a compact summary table (counts per tier + top 3 wins) and ask which tier/items to pack into `.agent/NEXT_TASK.md` via `/architect`.
