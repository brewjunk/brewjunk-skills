---
name: inspect
description: Single-thread, blind 2-axis pre-commit inspection of Builder's uncommitted work and .agent/LAST_RESULT.md (Standards blind first, then Spec).
disable-model-invocation: true
---

# Blind 2-Axis Code Inspection (Architect — Read-Only)

## Step 0: Strict Argument Gate (Validate First — Before Any Tool Calls)
Allowed grammar: `/inspect` (must be empty — reject any unexpected arguments or flags).
- If any argument is supplied, print ONLY the banner + error below and **stop immediately**:
```text
==================================================
  >> BREWJUNK SKILLS  |  /inspect
  -- [Architect // Blind 2-Axis] -----------------
==================================================
[ERROR] Unexpected argument.
Usage: /inspect
  (no arguments) -- inspect Builder's uncommitted work + .agent/LAST_RESULT.md
```

Print this header first when valid:
```text
==================================================
  >> BREWJUNK SKILLS  |  /inspect
  -- [Architect // Blind 2-Axis] -----------------
==================================================
```

Single-thread only. Run `/clear` before `/inspect` for strict blindness. Read-only — **NEVER edit source code or run Git writes.** Keep findings concrete, `file:line`-anchored, and plain-English.

## Step 1: Read Diff Once (Blind to Spec)
- Read `.agent/LAST_RESULT.md` (if present).
- Run `git status -sb`, `git diff --stat` (staged + unstaged), and `git ls-files --others --exclude-standard`.
- If nothing changed and no untracked source files exist, stop and say so.
- Read `git diff -- . ':(exclude)SPEC.md' ':(exclude)JOB-SHEET.md' ':(exclude)COMPLETED-JOBS.md'` (both `--cached` and unstaged) plus any untracked source files once. **Do NOT read `.agent/NEXT_TASK.md` or `SPEC.md` yet.**

## Step 2: Pass 1 — `## Standards` (Blind — Before Reading Spec)
Read `AGENTS.md`, `~/.gemini/MY_STYLE.md`, and `CODING_STANDARDS.md` (if present). Repo rules override everything; skip linter-enforced issues.
Print **`## Standards`** completely before reading any spec or brief:
- **Hard Violations:** Exact `file:line` + breached rule.
- **Judgement Smells** *(heuristics only — label "possible ...")*: Duplicated Code, Mysterious Name, Feature Envy, Data Clumps, Primitive Obsession, Repeated Switches, Shotgun Surgery, Divergent Change, Speculative Generality, Message Chains, Middle Man, Refused Bequest.

## Step 3: Pass 2 — `## Spec` (Read Spec Only After Pass 1 Is Printed)
Read `.agent/NEXT_TASK.md` and relevant sections of `SPEC.md` only after Pass 1 is printed.
Output **`## Spec`** quoting exact spec lines: **(a) Missing/Partial**, **(b) Scope Creep**, **(c) Wrong Behavior**.

## Step 4: Independent Summary & Decision Footer
Never merge or cross-rank axes. End with:
- **Standards:** `<count>` findings (worst: `<item or none>`)
- **Spec:** `<count>` findings (worst: `<item or none>`)
- **Decision:**
  - If clean: `Looks solid -- run /finish-job in Builder, then /clear.`
  - If issues found: `Issues found -- Shift+Tab to [write] and run /send-job to send a fix to Builder.`
