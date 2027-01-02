# Codebase Hygiene & Security Audit (Read-Only)

## Strict Scope

- **NEVER edit source files directly.** Write prioritized reports to `.agent/AUDIT_REPORT.md` (or `.agent/SECURITY_AUDIT.md` for `security`) and wait for the user to choose which tier/pass to pack into `.agent/NEXT_TASK.md`.
- **Redact secrets always:** Never print discovered keys/tokens verbatim — show `file:line` + `<REDACTED>`.
- **Token discipline:** NEVER bulk-read the codebase. Read `AGENTS.md`, `CODEBASE_MAP.md` (if present), and `~/.gemini/MY_STYLE.md` (if present, for hygiene sweeps). Run zero-token static tools first and open ONLY flagged `file:line` hunks.

## Hygiene Sweep (`/audit`, `/audit dupes`, `/audit lint`, `/audit style`)

1. **Load standards (tiny read):** Read `AGENTS.md`, `CODEBASE_MAP.md` (if present), and `~/.gemini/MY_STYLE.md` (if present).
2. **Run zero-token triage** (scoped to the requested argument, or all 3 hygiene checks if empty; skip unavailable tools cleanly):
   - **`dupes`:** Run `jscpd .` (honoring `.jscpd.json` if present; otherwise `jscpd . --min-lines 8 --min-tokens 50 --reporters ai`).
   - **`lint`:** Run stack tool from `AGENTS.md` (`lintDebug`, `detekt`, `ruff`, `vulture`, `biome`, `knip`, `clippy`, `staticcheck`).
   - **`style`:** List top 10 largest source files by line count + targeted grep for `TODO`/`FIXME`, large commented-out blocks, single-use wrappers, and duplicate helpers across `CODEBASE_MAP.md`.
3. **Selective verification:** Open ONLY the top flagged hunks to filter false positives (ignore framework entry points, `@Preview`, serialization DTOs, ORM/reflection hooks).
4. **Write `.agent/AUDIT_REPORT.md`** (max 15 findings total, exact `file:line`, 1–2 lines each):
   - **Tier 1 — Safe Deletions** | **Tier 2 — High-Value Deduplication** | **Tier 3 — Style & Readability** | **Skip List**.
5. Print a compact summary table (counts per tier + top 3 wins) and ask which tier/items to send via `/send-job` (already in `[write]` mode).

## Security Audit (`/audit security`)

1. **Zero-token surface triage:**
   - Check `.gitignore` & `git status` for leaked secrets, keystores, `.env`, or debug dumps.
   - Grep for hardcoded secrets/keys/tokens, `http://` URLs, disabled TLS checks, raw SQL interpolation, dynamic shell/eval calls, and unredacted error logging.
   - Run fast local scanners (`npm audit`, `pip-audit`, `cargo audit`, `lintDebug`, etc.) if installed.
2. **Selective boundary inspection:**
   - **Secrets & Storage:** Encryption at rest, backup exclusions, keychain/keystore, log redaction.
   - **Network & External Calls:** HTTPS enforcement, redirect/SSRF guards, response caps, timeouts, rate limits.
   - **Untrusted Input & AI Prompts:** Validation, path traversal/URI checks, prompt-injection delimiters, output caps.
   - **Auth, Permissions & Release Build:** Least-privilege manifests, debug/release splits, minification/obfuscation, CORS/headers.
3. **Write `.agent/SECURITY_AUDIT.md`** grouped by `Critical` / `High` / `Medium` / `Low` (`C-1`, `H-1`, `M-1`, `L-1`), each `<= 4` lines (`file:line`, concrete impact, minimal fix).
4. Print a severity count table + recommended Pass 1 (Critical/High) vs. Pass 2 (Medium/Low) grouping, and ask which pass to send via `/send-job` (already in `[write]` mode).
