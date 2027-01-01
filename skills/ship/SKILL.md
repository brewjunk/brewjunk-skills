---
name: ship
description: Inspect repo state, verify safely against AGENTS.md (reusing fresh Builder PASS receipts), guard against leaked secrets, commit with Conventional Commits, push, and check releases.
disable-model-invocation: true
---

# Git Ship (Verify, Commit & Push)

Print this header first:
```text
==================================================
  >> BREWJUNK SKILLS  |  /ship
  -- [Builder // Git Ship] -----------------------
==================================================
```

Never force-push, never commit secrets (`.env`, keystores, credentials, tokens), and never publish a tag or release without explicit user confirmation.

## 1. Inspect Repo State
Run read-only checks (PowerShell & POSIX safe):
- `git status -sb`
- `git diff --stat`
- `git log -n 5 --oneline`
- `git tag --sort=-v:refname` (show top 5) and `gh release list --limit 5` (only if `gh` is installed).

## 2. Guard, Verify, Commit & Push
- **If working tree has changes:**
  1. **Diff & untracked guard:** Inspect `git diff` and any untracked files (`??`). Refuse to stage secrets, temp artifacts, or accidental files. Stage explicitly by path (never blindly `git add -A` when unrelated untracked files exist).
  2. **Smart verification:** Check `.agent/LAST_RESULT.md`. If `Status: PASS` matches the current `HEAD` and exact changed files with no subsequent edits, do not waste time re-running verification. Otherwise run the **Full verify** command from `AGENTS.md` (fallback: `scripts/verify.*`, `package.json`, `Makefile`). **Stop if verification fails.**
  3. **Branch rule:** Feature work uses feature branches; small fixes/chores commit on `main` unless `AGENTS.md` says otherwise.
  4. **Commit & push:** Write a concise Conventional Commit (`feat:`, `fix:`, `refactor:`, `chore:`, `docs:`) grounded in the actual diff, then `git commit -m "..."` and `git push`.
- **If working tree is clean:** Skip committing. If local branch is ahead of upstream, run `git push`.

## 3. Release Check (Only When Relevant)
- If this repo already uses Git tags/GitHub Releases (or a version file changed in this commit), suggest the next logical semver tag and **stop to ask** before tagging or publishing.
- If the repo has no tags/releases yet, do not prompt unless the user asked to release.

## 4. Compact Receipt
End with 4 crisp bullets + reminder:
- **Branch & Sync:** `<branch>` (synced / ahead / behind)
- **Shipped:** `<short-sha> <message>` (or `Working tree clean`)
- **Latest Release:** `<tag>` (or `None`)
- **Next:** `Run /clear in Builder.`
