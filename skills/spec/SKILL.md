---
name: spec
description: Multi-turn read-only Spec Workshop in [think] mode. Explores goals, flows, edge cases, and non-goals before distilling SPEC.md.
argument-hint: "<brainstorm | update | write> [topic]"
disable-model-invocation: true
---
```text
==================================================
  >> BREWJUNK SKILLS  |  /spec
  -- [Architect // Read-Only] --------------------
==================================================
```
Print banner first. Args: `<brainstorm|update> <topic> | write`.
If invalid, print banner + `[ERROR] Invalid subcommand or missing topic.` + `Usage: /spec <brainstorm | update | write> [topic]` and stop.
Read `~/.gemini/antigravity-cli/brewjunk/refs/spec.md` and follow it exactly.
