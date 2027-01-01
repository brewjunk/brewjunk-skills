---
name: state
description: Architect-only session checkpoint. Saves compact context to .agent/STATE.md before /clear (/state save), or reloads it after /clear with a git drift check (/state resume).
disable-model-invocation: true
---

# Session State (Architect Only — Read-Only)

Single-thread only. **NEVER commit, push, edit source code, or close issues** — Git belongs strictly to `/ship` in Builder.

## Mode Detection
- Invoked with `resume` (e.g., `/state resume` or `/state resume <next instruction>`): run **Resume Mode**.
- Anything else (`/state` or `/state save`): run **Save Mode**.

---

## Save Mode (Before `/clear`)
Print this header first:
```text
==================================================
  >> BREWJUNK SKILLS  |  /state save
  -- [Architect // Read-Only] --------------------
==================================================
```

1. **Snapshot Git state (read-only):** Run `git branch --show-current`, `git log -1 --oneline`, and `git status --short`. Ensure `.agent/` exists.
2. **Write `.agent/STATE.md` (strictly < 40 lines, no raw diffs or secrets):**
   - `## Repo Snapshot`: Branch, `HEAD` short SHA + subject, dirty file count/list (or `clean`), last `.agent/LAST_RESULT.md` status (if present).
   - `## Goal`: 1–2 plain-English sentences.
   - `## Locked Decisions & Dead Ends`: Choices already settled + rejected ideas (why).
   - `## Key Files`: Up to 5 `path` — short responsibility bullets.
   - `## Next Step`: Single concrete next action + short remaining queue.
   - `## Constraints`: Active guardrails or user rules to preserve.
3. Reply with 2 lines and stop:
   - `Saved .agent/STATE.md (<branch> @ <sha>).`
   - `Run /clear, then /state resume.`

---

## Resume Mode (After `/clear`)
Print this header first:
```text
==================================================
  >> BREWJUNK SKILLS  |  /state resume
  -- [Architect // Read-Only] --------------------
==================================================
```

1. **Load & check drift:** Read `.agent/STATE.md` (stop if missing). Compare current `git branch --show-current`, `git log -1 --oneline`, and `git status --short` against `## Repo Snapshot`, and run `git log <saved-sha>..HEAD --oneline` for newer commits. Also check `.agent/LAST_RESULT.md` if modified since save.
2. **Print concise briefing** (plain-English, scannable):
   - **Goal:** 1 sentence.
   - **Drift / Updates:** `None` or exact new commits / Builder receipt changes.
   - **Constraints:** 1 line.
   - **Next Step:** Concrete next action (+ up to 3 remaining queued items).
3. **Checkpoint:**
   - If the user passed a next instruction with `/state resume ...`, proceed immediately.
   - Otherwise ask once: `Ready to proceed with Next Step, or pick another item?` and wait.
4. **Cleanup:** Delete `.agent/STATE.md` only once work on the next step begins.
