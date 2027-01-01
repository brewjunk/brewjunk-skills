---
name: review
description: Single-thread, blind 2-axis code review (Standards first, then Spec) of changes since a commit, branch, tag, or merge-base.
argument-hint: "<git-ref> [--inline]"
disable-model-invocation: true
---

# Blind 2-Axis Code Review

## Step 0: Strict Argument Gate (Validate First — Before Any Tool Calls)
Allowed grammar: `/review <git-ref>` OR `/review <git-ref> --inline` (exactly one `<git-ref>` required; `--inline` is the only allowed flag).
- If `<git-ref>` is missing or an unknown flag is passed, print ONLY the banner + error below and **stop immediately**:
```text
==================================================
  >> BREWJUNK SKILLS  |  /review
  -- [Reviewer // Blind 2-Axis] ------------------
==================================================
[ERROR] Missing required <git-ref> or invalid flag.
Usage: /review <git-ref> [--inline]
  <git-ref> -- commit SHA, tag, main, or HEAD~N
  --inline  -- intentionally bypass the fresh-context gate
```

Print this header first when valid:
```text
==================================================
  >> BREWJUNK SKILLS  |  /review
  -- [Reviewer // Blind 2-Axis] ------------------
==================================================
```

Single-thread only. Keep findings concrete, `file:line`-anchored, and plain-English.

## Step 1: Context Freshness Gate
If this session has already edited code or debugged tests on this diff (and `--inline` was NOT passed), **pause** and warn about author bias:
- Show exact fresh command: `/clear` -> `/review <git-ref>`
- Ask whether to clear first or proceed inline.

## Step 2: Pin Fixed Point & Read Diff Once
Run `git rev-parse <git-ref>` (stop if invalid), `git log <git-ref>..HEAD --oneline`, `git diff --stat --merge-base <git-ref>`, and `git ls-files --others --exclude-standard`.
If nothing changed, stop and say so. Otherwise read `git diff --merge-base <git-ref>` once. **Do NOT read any spec or issue yet.**

## Step 3: Pass 1 — `## Standards` (Blind — Before Reading Spec)
Read `AGENTS.md`, `~/.gemini/MY_STYLE.md`, and `CODING_STANDARDS.md` (if present). Repo rules override everything; skip linter-enforced issues.
Output **`## Standards`** now:
- **Hard Violations:** Exact `file:line` + breached rule.
- **Judgement Smells** *(heuristics only — label "possible ...")*: Duplicated Code, Mysterious Name, Feature Envy, Data Clumps, Primitive Obsession, Repeated Switches, Shotgun Surgery, Divergent Change, Speculative Generality, Message Chains, Middle Man, Refused Bequest.

## Step 4: Pass 2 — `## Spec` (Read Spec Only After Pass 1 Is Printed)
Locate spec in order: (1) `#N` in commit messages (`gh issue view N --json title,body`), (2) `.agent/NEXT_TASK.md` if matching, (3) `SPEC.md` / `TASKS.md` / `docs/`, (4) ask once or output `No spec available`.
Output **`## Spec`** quoting exact spec lines: **(a) Missing/Partial**, **(b) Scope Creep**, **(c) Wrong Behavior**.

## Step 5: Independent Summary
Never merge or cross-rank axes. End with 2 lines:
- **Standards:** `<count>` findings (worst: `<item or none>`)
- **Spec:** `<count>` findings (worst: `<item or none>`)
