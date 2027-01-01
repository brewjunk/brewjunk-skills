---
name: security
description: Token-efficient, read-only security and attack-surface audit. Runs zero-token secret/config triage first, inspects high-risk boundaries selectively, and writes .agent/SECURITY_AUDIT.md.
argument-hint: "[secrets | deps]"
disable-model-invocation: true
---

# Security & Hardening Audit (Read-Only)

## Step 0: Strict Argument Gate (Validate First — Before Any Tool Calls)
Allowed grammar: `/security` (empty) OR `/security <secrets | deps>` (exact single token).
- If any other argument is supplied, print ONLY the banner + error below and **stop immediately**:
```text
==================================================
  >> BREWJUNK SKILLS  |  /security
  -- [Architect // Security] ---------------------
==================================================
[ERROR] Invalid security scope.
Usage: /security [secrets | deps]
  (empty) -- full attack-surface audit
  secrets -- fast leak, .gitignore & config sweep only
  deps    -- dependency, manifest & permission audit only
```

Print this header first when valid:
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
1. **Zero-token surface triage** (filtered if `secrets` or `deps` was passed):
   - Check `.gitignore` & `git status` for leaked secrets, keystores, `.env`, or debug dumps.
   - Grep for hardcoded secrets/keys/tokens, `http://` URLs, disabled TLS checks, raw SQL interpolation, dynamic shell/eval calls, and unredacted error logging.
   - Run fast local scanners (`npm audit`, `pip-audit`, `cargo audit`, `lintDebug`, etc.) if installed.
2. **Selective boundary inspection** (full mode or relevant scope):
   - **Secrets & Storage:** Encryption at rest, backup exclusions, keychain/keystore, log redaction.
   - **Network & External Calls:** HTTPS enforcement, redirect/SSRF guards, response caps, timeouts, rate limits.
   - **Untrusted Input & AI Prompts:** Validation, path traversal/URI checks, prompt-injection delimiters, output caps.
   - **Auth, Permissions & Release Build:** Least-privilege manifests, debug/release splits, minification/obfuscation, CORS/headers.
3. **Write `.agent/SECURITY_AUDIT.md`** grouped by `Critical` / `High` / `Medium` / `Low` (`C-1`, `H-1`, `M-1`, `L-1`), each `<= 4` lines (`file:line`, concrete impact, minimal fix).
4. Print a severity count table + recommended Pass 1 (Critical/High) vs. Pass 2 (Medium/Low) grouping, and ask which pass to send via `/send-job` (already in `[write]` mode).
