---
name: review
description: Single-thread, blind 2-axis code review (Standards first, then Spec) of changes since a commit, branch, tag, or merge-base.
disable-model-invocation: true
---

# Blind 2-Axis Code Review

Print this header first:
```text
==================================================
  >> BREWJUNK SKILLS  |  /review
  -- [Reviewer // Blind 2-Axis] ------------------
==================================================
```

Single-thread only. Keep findings concrete, file:line-anchored, and plain-English.

## Step 1: Context Freshness Gate
If this session has already edited code or debugged tests on this diff, **pause** and warn about author bias:
- Show exact fresh command: `/clear` -> `/review <fixed-point>`
- Ask whether to clear first or proceed `inline` (skip this gate if the session is fresh or user passed `inline`).

## Step 2: Pin Fixed Point & Read Diff Once
Use the user's `<fixed-point>` (commit SHA, tag, `main`, `HEAD~1`, etc.; ask if missing). Run:
- `git rev-parse <fixed-point>` (stop if invalid)
- `git log <fixed-point>..HEAD --oneline`
- `git diff --stat --merge-base <fixed-point>` and `git ls-files --others --exclude-standard`

If nothing changed, stop and say so. Otherwise read `git diff --merge-base <fixed-point>` once (chunk selectively if huge). **Do NOT read any spec or issue yet.**

## Step 3: Pass 1 — `## Standards` (Blind — Before Reading Spec)
Read `AGENTS.md`, `~/.gemini/MY_STYLE.md`, and `CODING_STANDARDS.md` (if present). Repo rules override everything; skip issues linters already enforce.

Output **`## Standards`** now, separating:
- **Hard Violations:** Exact `file:line` + breached rule from `AGENTS.md` / `MY_STYLE.md`.
- **Judgement Smells** *(heuristics only — label as "possible ...")*: Duplicated Code, Mysterious Name, Feature Envy, Data Clumps, Primitive Obsession, Repeated Switches, Shotgun Surgery, Divergent Change, Speculative Generality, Message Chains, Middle Man, Refused Bequest.

## Step 4: Pass 2 — `## Spec` (Read Spec Only After Pass 1 Is Printed)
Locate the originating spec in order:
1. Path or `#N` issue passed by user (or referenced in commit messages -> `gh issue view N --json title,body`)
2. `.agent/NEXT_TASK.md` (if it matches this diff)
3. Matching section in `SPEC.md` / `TASKS.md` / `docs/`
4. If none found, ask once; if none exists, output `No spec available`.

Output **`## Spec`**, quoting the exact requirement line for each finding:
- **(a) Missing / Partial** requirements
- **(b) Scope Creep** (unrequested behavior)
- **(c) Wrong Behavior** vs. spec

## Step 5: Independent Summary
Never merge or cross-rank the two axes. End with 2 lines:
- **Standards:** `<count>` findings (worst: `<item or none>`)
- **Spec:** `<count>` findings (worst: `<item or none>`)
