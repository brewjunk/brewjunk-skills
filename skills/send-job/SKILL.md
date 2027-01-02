---
name: send-job
description: Sends the next undone ([ ]) job from JOB-SHEET.md (or a specific numbered job like /send-job 132, or an /inspect fix loop) by briefly inspecting relevant live code hunks and writing the concise (< 45-line) .agent/NEXT_TASK.md work order for Builder.
argument-hint: "[job#]"
disable-model-invocation: true
---
```text
==================================================
  >> BREWJUNK SKILLS  |  /send-job
  -- [Architect // Handoff] ----------------------
==================================================
```
Print banner first. Args: `[job#]` (optional digits only).
If invalid, print banner + `[ERROR] Unknown flag or invalid argument.` + `Usage: /send-job [job#]` and stop.
Read `~/.gemini/antigravity-cli/brewjunk/refs/send-job.md` and follow it exactly.
