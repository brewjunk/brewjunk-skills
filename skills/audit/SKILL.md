---
name: audit
description: Token-efficient, read-only codebase hygiene audit. Runs zero-token static scanners first to find dead code, duplication, bloat, and style drift, then writes .agent/AUDIT_REPORT.md.
argument-hint: "[dupes | lint | style]"
disable-model-invocation: true
---

# Codebase Efficiency & De-Slop Audit (Read-Only)

## Step 0: Strict Argument Gate (Validate First — Before Any Tool Calls)
Allowed grammar: `/audit` (empty) OR `/audit <dupes | lint | style>` (exact single token).
- If any other argument is supplied, print ONLY the banner + error below and **stop immediately**:
```text
==================================================
  >> BREWJUNK SKILLS  |  /audit
  -- [Architect // Zero-Token] -------------------
==================================================
[ERROR] Invalid audit scope.
Usage: /audit [dupes | lint | style]
  (empty) -- full zero-token hygiene sweep
  dupes   -- jscpd duplicate-block scan only
  lint    -- native linter / dead-code scan only
  style   -- oversized files & MY_STYLE.md drift scan only
```

Print this header first when valid:
```text
==================================================
  >> BREWJUNK SKILLS  |  /audit
  -- [Architect // Zero-Token] -------------------
==================================================
```

## Strict Scope
- **NEVER edit source files directly.** Write a prioritized report to `.agent/AUDIT_REPORT.md` and wait for the user to choose which tier/items to pack into `.agent/NEXT_TASK.md`.
- **Token discipline:** NEVER bulk-read the codebase. Run zero-token static tools first and open ONLY flagged `file:line` hunks.

## Workflow
1. **Load standards (tiny read):** Read `AGENTS.md`, `CODEBASE_MAP.md` (if present), and `~/.gemini/MY_STYLE.md` (if present).
2. **Run zero-token triage** (scoped to the requested argument, or all 4 if empty; skip unavailable tools cleanly):
   - **`dupes`:** Run `jscpd .` (honoring `.jscpd.json` if present; otherwise `jscpd . --min-lines 8 --min-tokens 50 --reporters ai`).
   - **`lint`:** Run stack tool from `AGENTS.md` (`lintDebug`, `detekt`, `ruff`, `vulture`, `biome`, `knip`, `clippy`, `staticcheck`).
   - **`style`:** List top 10 largest source files by line count + targeted grep for `TODO`/`FIXME`, large commented-out blocks, single-use wrappers, and duplicate helpers across `CODEBASE_MAP.md`.
3. **Selective verification:** Open ONLY the top flagged hunks to filter false positives (ignore framework entry points, `@Preview`, serialization DTOs, ORM/reflection hooks).
4. **Write `.agent/AUDIT_REPORT.md`** (max 15 findings total, exact `file:line`, 1–2 lines each):
   - **Tier 1 — Safe Deletions** | **Tier 2 — High-Value Deduplication** | **Tier 3 — Style & Readability** | **Skip List**.
5. Print a compact summary table (counts per tier + top 3 wins) and ask which tier/items to send via `/send-job` (already in `[write]` mode).
