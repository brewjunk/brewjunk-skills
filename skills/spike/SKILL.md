---
name: spike
description: Stack-agnostic pre-planning technical investigation. Checks local repo context if present, verifies live docs/versions/limits/gotchas, and writes a compact <60-line .agent/RESEARCH.md for /spec, /create-jobs, or /send-job.
argument-hint: "<topic or question>"
disable-model-invocation: true
---
```text
==================================================
  >> BREWJUNK SKILLS  |  /spike
  -- [Architect // Research Spike] ---------------
==================================================
```
Print banner first. Args: `<topic or question>` (non-empty).
If invalid, print banner + `[ERROR] Missing topic or question.` + `Usage: /spike <topic or question>` and stop.
Read `~/.gemini/antigravity-cli/brewjunk/refs/spike.md` and follow it exactly.
