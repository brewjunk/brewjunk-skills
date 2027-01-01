---
name: security
description: Token-efficient, read-only security and attack-surface audit. Runs zero-token secret/config triage first, inspects high-risk boundaries selectively, and writes .agent/SECURITY_AUDIT.md.
disable-model-invocation: true
---

# Security & Hardening Audit (Read-Only)

Print this header first:
```text
==================================================
  >> BREWJUNK SKILLS  |  /security
  -- [Architect // Security] ---------------------
==================================================
```

## Strict Scope
- **NEVER edit source files directly.** Write findings to `.agent/SECURITY_AUDIT.md` and let the user pick remediation passes to pack into `.agent/NEXT_TASK.md`.
- **Redact secrets always:** Never print discovered keys/tokens verbatim — show `file:line` + `<REDACTED>`.
- **Token discipline:** Read `AGENTS.md` and `CODEBASE_MAP.md` first. Run zero-token scans, then inspect ONLY flagged security boundaries.

## Workflow
1. **Zero-token surface triage:**
   - Check `.gitignore` & `git status` for leaked secrets, keystores, `.env`, or debug dumps.
   - Grep for hardcoded secrets/keys/tokens, `http://` URLs, disabled TLS checks, raw SQL interpolation, dynamic shell/eval calls, and unredacted error logging.
   - Run any installed security/lint scanner (`npm audit`, `pip-audit`, `cargo audit`, `lintDebug`, etc.) if fast and local.
2. **Selective boundary inspection** (inspect only files relevant to this repo's stack):
   - **Secrets & Storage:** Encryption at rest, backup exclusions, keychain/keystore usage, secret redaction in logs/errors.
   - **Network & External Calls:** HTTPS enforcement, redirect/SSRF guards, response size caps, timeouts, rate limits.
   - **Untrusted Input & AI Prompts:** Input validation, path traversal / URI scheme checks, prompt-injection delimiters, output caps.
   - **Auth, Permissions & Release Build:** Least-privilege manifests/permissions, debug vs. release splits, minification/obfuscation, CORS/headers.
3. **Write `.agent/SECURITY_AUDIT.md`** grouped by severity (`Critical`, `High`, `Medium`, `Low`) with IDs (`C-1`, `H-1`, `M-1`, `L-1`). Each item strictly <= 4 lines:
   - Exact `file:line`
   - Concrete exploit/impact (no theoretical filler)
   - Minimal, actionable fix
4. Print a severity count table + recommended Pass 1 (Critical/High) vs. Pass 2 (Medium/Low) grouping, and ask which pass to pack into `.agent/NEXT_TASK.md`.
