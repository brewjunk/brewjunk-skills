---
name: state
description: Architect-only session checkpoint (usable from any Architect stage, including brainstorming, near ~140k tokens). Saves compact context to .agent/STATE.md in [write] mode (/state save), and reloads it after /clear in either [write] or [think] mode (/state resume).
argument-hint: "<save | resume>"
disable-model-invocation: true
---

# Session State (Architect Only)

Single-thread only. **NEVER commit, push, edit source code, or close issues** — Git belongs strictly to `/finish-job` in Builder.

## Step 0: Strict Argument Gate (Validate First — Before Any Tool Calls)
Allowed grammar: `/state save` OR `/state resume` (exact single token required; bare `/state` or any other argument is rejected).
- If missing or invalid, print ONLY the banner + error below and **stop immediately**:
```text
==================================================
  >> BREWJUNK SKILLS  |  /state
  -- [Architect // Session State] ----------------
==================================================
[ERROR] Invalid or missing argument.
Usage: /state <save | resume>
  save   -- snapshot session context to .agent/STATE.md before /clear
  resume -- reload .agent/STATE.md after /clear with a git drift check
```

---

## Save Mode (`/state save` — `[write]` Mode)
Print this header first:
```text
==================================================
  >> BREWJUNK SKILLS  |  /state save
  -- [Architect // Save State] -------------------
==================================================
```

1. **Snapshot Git state (read-only):** Run `git branch --show-current`, `git log -1 --oneline`, and `git status --short`. Ensure `.agent/` exists.
2. **Write `.agent/STATE.md` (strictly `< 40` lines, no raw diffs or secrets):**
   - `## Repo Snapshot`: Branch, `HEAD` short SHA + subject, dirty file count/list (or `clean`), last `.agent/LAST_RESULT.md` status (if present).
   - `## Goal`: 1–2 plain-English sentences.
   - `## Locked Decisions & Dead Ends`: Settled choices + rejected approaches (why).
   - `## Key Files`: Up to 5 `path` — short responsibility bullets.
   - `## Next Step`: Single concrete next action + short remaining queue.
   - `## Constraints`: Active guardrails or user rules to preserve.
3. Reply with 2 lines and stop:
   - `Saved .agent/STATE.md (<branch> @ <sha>).`
   - `Run /clear, then /state resume (in [write] or [think] mode).`

---

## Resume Mode (`/state resume` — `[write]` or `[think]` Mode)
Print this header first:
```text
==================================================
  >> BREWJUNK SKILLS  |  /state resume
  -- [Architect // Resume State] -----------------
==================================================
```

1. **Load & check drift:** Read `.agent/STATE.md` (stop if missing). Compare current `git branch --show-current`, `git log -1 --oneline`, and `git status --short` against `## Repo Snapshot`, and run `git log <saved-sha>..HEAD --oneline` for newer commits. Check `.agent/LAST_RESULT.md` if modified since save.
2. **Print concise briefing:**
   - **Goal:** 1 sentence.
   - **Drift / Updates:** `None` or exact new commits / Builder receipt changes.
   - **Constraints:** 1 line.
   - **Next Step:** Concrete next action (+ up to 3 remaining queued items).
3. **Checkpoint:** Ask once: `Ready to proceed with Next Step, or pick another item?` and wait.
4. **Cleanup:** Delete `.agent/STATE.md` once work on the next step begins (when in `[write]` mode; if resuming in `[think]` mode, leave it to be overwritten on the next `/state save`).
