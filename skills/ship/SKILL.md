---
name: ship
description: Inspect repo state, verify safely against AGENTS.md (reusing fresh Builder PASS receipts), guard against leaked secrets, commit with Conventional Commits, push, and check releases.
argument-hint: "[check | release]"
disable-model-invocation: true
---

# Git Ship (Verify, Commit & Push)

## Step 0: Strict Argument Gate (Validate First — Before Any Tool Calls)
Allowed grammar: `/ship` (empty) OR `/ship check` OR `/ship release` (exact single token).
- If any other argument is supplied, print ONLY the banner + error below and **stop immediately**:
```text
==================================================
  >> BREWJUNK SKILLS  |  /ship
  -- [Builder // Git Ship] -----------------------
==================================================
[ERROR] Invalid mode.
Usage: /ship [check | release]
  (empty) -- verify, commit & push changes
  check   -- read-only dry-run (status, diff, secret scan, verify status)
  release -- verify, commit, push & guided tag/release flow
```

Print this header first when valid:
```text
==================================================
  >> BREWJUNK SKILLS  |  /ship
  -- [Builder // Git Ship] -----------------------
==================================================
```

Never force-push, never commit secrets (`.env`, keystores, credentials, tokens), and never publish a tag or release without explicit user confirmation.

## 1. Inspect Repo State
Run read-only checks (PowerShell & POSIX safe):
- `git status -sb`, `git diff --stat`, `git log -n 5 --oneline`
- `git tag --sort=-v:refname` (top 5) and `gh release list --limit 5` (only if `gh` is installed).

## 2. Mode Execution
- **If `check`:** Inspect `git diff` and untracked files (`??`) for secrets/stray files, report whether `.agent/LAST_RESULT.md` has a fresh `PASS` matching `HEAD`, and **stop without staging, committing, or pushing**.
- **If empty or `release`:**
  1. **Diff & untracked guard:** Inspect `git diff` and `??` files. Refuse to stage secrets or temp files. Stage explicitly by path (never blindly `git add -A` when unrelated untracked files exist).
  2. **Smart verification:** Check `.agent/LAST_RESULT.md`. If `Status: PASS` matches current `HEAD` and exact changed files with no subsequent edits, reuse it. Otherwise run the **Full verify** command from `AGENTS.md` (fallback: `scripts/verify.*`, `package.json`, `Makefile`). **Stop if verification fails.**
  3. **Branch rule:** Feature work uses feature branches; small fixes/chores commit on `main` unless `AGENTS.md` says otherwise.
  4. **Commit & push:** Draft a concise Conventional Commit (`feat:`, `fix:`, `refactor:`, `chore:`, `docs:`) grounded in the diff, then `git commit -m "..."` and `git push` (if tree is clean and ahead, just `git push`).

## 3. Release Check
- If invoked as `/ship release` (or if tags/releases already exist or a version file changed), suggest the next logical semver tag and **stop to ask** before tagging or publishing.

## 4. Compact Receipt
End with 4 crisp bullets:
- **Branch & Sync:** `<branch>` (synced / ahead / behind)
- **Shipped:** `<short-sha> <message>` (or `Dry-run complete` / `Working tree clean`)
- **Latest Release:** `<tag>` (or `None`)
- **Next:** `Run /clear in Builder.`
