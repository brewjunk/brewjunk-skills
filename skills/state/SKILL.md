---
name: state
description: Architect-only session checkpoint (usable from any Architect stage, including brainstorming, near ~140k tokens). Saves compact context to .agent/STATE.md in [write] mode (/state save), and reloads it after /clear in either [write] or [think] mode (/state resume).
argument-hint: "<save | resume>"
disable-model-invocation: true
---
```text
==================================================
  >> BREWJUNK SKILLS  |  /state
  -- [Architect // Session State] ----------------
==================================================
```
Print banner first. Args: `<save | resume>`.
If invalid, print banner + `[ERROR] Invalid or missing argument.` + `Usage: /state <save | resume>` and stop.
Read `~/.gemini/antigravity-cli/brewjunk/refs/state.md` and follow it exactly.
