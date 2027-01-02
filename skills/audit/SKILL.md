---
name: audit
description: Token-efficient, read-only hygiene & security audit. Runs zero-token static scanners first (dupes, lint, style, or security) and writes .agent/AUDIT_REPORT.md or .agent/SECURITY_AUDIT.md.
argument-hint: "[dupes | lint | style | security]"
disable-model-invocation: true
---
```text
==================================================
  >> BREWJUNK SKILLS  |  /audit
  -- [Architect // Zero-Token] -------------------
==================================================
```
Print banner first. Args: `[dupes | lint | style | security]`.
If invalid, print banner + `[ERROR] Invalid audit scope.` + `Usage: /audit [dupes | lint | style | security]` and stop.
Read `~/.gemini/antigravity-cli/brewjunk/refs/audit.md` and follow it exactly.
