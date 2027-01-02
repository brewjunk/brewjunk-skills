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
- **If `check`:** Inspect `git diff` and untracked files (`??`) for secrets/stray files, report whether `.agent/LAST_RESULT.md` has a fresh `PASS` matching `Job:`, `Base Commit:` (`HEAD`), and live `node "$HOME/.gemini/antigravity-cli/brewjunk/worktree-hash.js"`, report the pending archive entry (`COMPLETED-JOBS.md` / `JOB-SHEET.md`, or `TASKS.md` fallback) without editing it, and **stop without editing, staging, committing, or pushing**.
- **If empty or `release`:**
  1. **Diff & untracked guard:** Inspect `git diff` and `??` files. Refuse to stage secrets or temp files. Stage explicitly by path (never blindly `git add -A` when unrelated untracked files exist). When no `.agent/NEXT_TASK.md` exists, standalone `docs:` commits are allowed for planning files (`SPEC.md`, `JOB-SHEET.md`, `COMPLETED-JOBS.md`, `/init-project` output).
  2. **Smart verification:** Check `.agent/LAST_RESULT.md`. Reuse `Status: PASS` **ONLY** when `Job:` matches `.agent/NEXT_TASK.md`, `Base Commit:` matches current `HEAD`, **AND** live `node "$HOME/.gemini/antigravity-cli/brewjunk/worktree-hash.js"` matches `Worktree Hash:`. Otherwise run the **Full verify** command from `AGENTS.md` (fallback: `scripts/verify.*`, `package.json`, `Makefile`). **Stop if verification fails.**
  3. **Mandatory job closeout (pre-commit):** Skip if committing standalone planning `docs:` with no `.agent/NEXT_TASK.md`. Otherwise, before running `git add`, identify `#<N>: <title>` from `.agent/NEXT_TASK.md` / `.agent/LAST_RESULT.md`, remove the completed job block from `JOB-SHEET.md`, append `- [x] #<N> (<YYYY-MM-DD>): <title>` to `COMPLETED-JOBS.md` (creating it if absent; fallback: mark done in `TASKS.md`), and explicitly stage both files so job progress stays in sync with Git.
  4. **Branch rule:** Feature work uses feature branches; small fixes/chores commit on `main` unless `AGENTS.md` says otherwise.
  5. **Commit & push:** Run `git add <paths>` and `git commit -m "..."` as **separate commands** using a concise Conventional Commit (`feat:`, `fix:`, `refactor:`, `chore:`, `docs:`) grounded in the diff. Right after `git commit` succeeds (empty or `release` mode only—never `check`), delete `.agent/NEXT_TASK.md` if present while keeping `.agent/LAST_RESULT.md` intact, then run `git push` (use `git push -u origin <branch>` when no upstream is set; if tree is clean and ahead, just push).

## 3. Release Check
- If invoked as `/finish-job release` (or if tags/releases already exist or a version file changed), suggest the next logical semver tag and **stop to ask** before tagging or publishing.

## 4. Compact Receipt
End with crisp bullets:
- **Branch & Sync:** `<branch>` (synced / ahead / behind)
- **Finished:** `<short-sha> <message>` (or `Dry-run complete` / `Working tree clean`)
- **Closeout:** `Archived #<N> -> COMPLETED-JOBS.md` (or `TASKS.md updated` / `docs: commit`) / `.agent/NEXT_TASK.md deleted` (or `N/A` in `check` mode)
- **Latest Release:** `<tag>` (or `None`)
- **Next:** `Run /clear in Builder.`
