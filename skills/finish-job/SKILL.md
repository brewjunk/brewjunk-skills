---
name: finish-job
description: Builder-owned Git finish. Verifies repo state (reusing fresh Builder PASS receipts), guards against leaked secrets, marks the completed job done on JOB-SHEET.md, commits with Conventional Commits, pushes, and reminds to /clear Builder.
argument-hint: "[check | release]"
disable-model-invocation: true
---

# Finish Job (Builder — Verify, Commit & Push)

## Step 0: Strict Argument Gate (Validate First — Before Any Tool Calls)
Allowed grammar: `/finish-job` (empty) OR `/finish-job check` OR `/finish-job release` (exact single token).
- If any other argument is supplied, print ONLY the banner + error below and **stop immediately**:
```text
==================================================
  >> BREWJUNK SKILLS  |  /finish-job
  -- [Builder // Commit & Push] ------------------
==================================================
[ERROR] Invalid mode.
Usage: /finish-job [check | release]
  (empty) -- verify, commit & push changes
  check   -- read-only dry-run (status, diff, secret scan, verify status)
  release -- verify, commit, push & guided tag/release flow
```

Print this header first when valid:
```text
==================================================
  >> BREWJUNK SKILLS  |  /finish-job
  -- [Builder // Commit & Push] ------------------
==================================================
```

Never force-push, never commit secrets (`.env`, keystores, credentials, tokens), and never publish a tag or release without explicit user confirmation.

## 1. Inspect Repo State
Run read-only checks (PowerShell & POSIX safe):
- `git status -sb`, `git diff --stat`, `git log -n 5 --oneline`
- `git tag --sort=-v:refname` (top 5) and `gh release list --limit 5` (only if `gh` is installed).

## 2. Mode Execution
- **If `check`:** Inspect `git diff` and untracked files (`??`) for secrets/stray files, report whether `.agent/LAST_RESULT.md` has a fresh `PASS` matching `HEAD`, report the pending `- [x] ~~...~~` entry in `JOB-SHEET.md` (or `TASKS.md` if present) without editing it, and **stop without editing, staging, committing, or pushing**.
- **If empty or `release`:**
  1. **Diff & untracked guard:** Inspect `git diff` and `??` files. Refuse to stage secrets or temp files. Stage explicitly by path (never blindly `git add -A` when unrelated untracked files exist).
  2. **Smart verification:** Check `.agent/LAST_RESULT.md`. If `Status: PASS` matches current `HEAD` and exact changed files with no subsequent edits, reuse it. Otherwise run the **Full verify** command from `AGENTS.md` (fallback: `scripts/verify.*`, `package.json`, `Makefile`). **Stop if verification fails.**
  3. **Mandatory job closeout (pre-commit):** Before running `git add`, identify the completed job from `.agent/NEXT_TASK.md` / `.agent/LAST_RESULT.md`, mark it `- [x] ~~...~~` in `JOB-SHEET.md` (or `TASKS.md` if present), and explicitly stage that file in the commit so job progress stays in sync with Git.
  4. **Branch rule:** Feature work uses feature branches; small fixes/chores commit on `main` unless `AGENTS.md` says otherwise.
  5. **Commit & push:** Draft a concise Conventional Commit (`feat:`, `fix:`, `refactor:`, `chore:`, `docs:`) grounded in the diff, then `git commit -m "..."`. Right after `git commit` succeeds (empty or `release` mode only—never `check`), delete `.agent/NEXT_TASK.md` if present while keeping `.agent/LAST_RESULT.md` intact, then `git push` (if tree is clean and ahead, just `git push`).

## 3. Release Check
- If invoked as `/finish-job release` (or if tags/releases already exist or a version file changed), suggest the next logical semver tag and **stop to ask** before tagging or publishing.

## 4. Compact Receipt
End with crisp bullets:
- **Branch & Sync:** `<branch>` (synced / ahead / behind)
- **Finished:** `<short-sha> <message>` (or `Dry-run complete` / `Working tree clean`)
- **Closeout:** `JOB-SHEET.md updated` (or `TASKS.md updated`) / `.agent/NEXT_TASK.md deleted` (or `N/A` in `check` mode)
- **Latest Release:** `<tag>` (or `None`)
- **Next:** `Run /clear in Builder.`
