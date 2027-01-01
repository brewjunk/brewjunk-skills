---
name: spike
description: Stack-agnostic pre-planning technical investigation. Checks local repo context if present, verifies live docs/versions/limits/gotchas, and writes a compact <60-line .agent/RESEARCH.md for /spec, /create-jobs, or /send-job.
argument-hint: "<topic or question>"
disable-model-invocation: true
---

# Technical Research Spike (Architect — Pre-Planning)

## Step 0: Strict Argument Gate (Validate First — Before Any Tool Calls)
Allowed grammar: `/spike <topic or question>` (non-empty plain-English topic or technical question required).
- If missing or empty, print ONLY the banner + error below and **stop immediately**:
```text
==================================================
  >> BREWJUNK SKILLS  |  /spike
  -- [Architect // Research Spike] ---------------
==================================================
[ERROR] Missing topic or question.
Usage: /spike <topic or question>
  <topic or question> -- check local context, verify live docs/versions/limits, write .agent/RESEARCH.md (<60 lines)
```

Print this header first when valid:
```text
==================================================
  >> BREWJUNK SKILLS  |  /spike
  -- [Architect // Research Spike] ---------------
==================================================
```

## Strict Scope
- **NEVER edit source code, build configs, or run build/test/git-write commands.**
- **Write ONLY to `.agent/RESEARCH.md`** (strictly `< 60` lines).
- **NEVER bulk-read source code.**

## Workflow (Use in `[write]` Mode)
1. **Local context check (zero bulk reads):** Check for `AGENTS.md`, `CODEBASE_MAP.md`, or root manifests (`package.json`, `pyproject.toml`, `Cargo.toml`, `go.mod`, `*.csproj`, `build.gradle*`, etc.).
   - If the folder is empty, note `None (greenfield)` and proceed straight to research.
   - If skeleton or existing code exists, note the pinned stack/versions and inspect only directly relevant config or entry files if needed.
2. **Live verification:** Use web search and docs tools to verify current stable versions, breaking changes, API limits, licensing/pricing quirks, and compatibility with the detected stack. Never guess from stale memory — mark any detail that cannot be verified live as `UNVERIFIED`.
3. **Write `.agent/RESEARCH.md` (strictly `< 60` lines)** with these exact sections:
   - `## Question & Date`
   - `## Repo Context` (`None (greenfield)` or detected stack/versions)
   - `## Verified Facts & Versions`
   - `## Gotchas & Constraints`
   - `## Options Compared` (2-3 paths with plain-English trade-offs + recommended pick)
   - `## Sources` (exact URLs checked, or `UNVERIFIED` note)
4. **End with these exact 2 lines:**
   ```text
   Wrote .agent/RESEARCH.md (<N> lines).
   Run /clear to flush search noise, then switch to [think] mode for /spec brainstorm (or stay in [write] for /create-jobs / /send-job).
   ```
