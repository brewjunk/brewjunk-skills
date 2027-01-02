---
name: init-project
description: Interactive project bootstrapper for any common language. Auto-detects stack, runs a 4-question check-in, optionally installs zero-token local analyzers, and generates lean AGENTS.md, GEMINI.md, CODEBASE_MAP.md, JOB-SHEET.md, and .jscpd.json.
argument-hint: "[refresh]"
disable-model-invocation: true
---
```text
==================================================
  >> BREWJUNK SKILLS  |  /init-project
  -- [Architect // Bootstrap] --------------------
==================================================
```
Print banner first. Args: `[refresh]`.
If invalid, print banner + `[ERROR] Invalid argument.` + `Usage: /init-project [refresh]` and stop.
Read `~/.gemini/antigravity-cli/brewjunk/refs/init-project.md` and follow it exactly.
