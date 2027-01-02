# JOB-SHEET.md — brewjunk-skills

Next Job #: 19

Ordered Builder-sized checklist (`[ ]` pending) derived from `SPEC.md` and `.agent/OPUS_AUDIT.md`. Completed jobs are archived to `COMPLETED-JOBS.md`.

## Wave 3 — Installer Hardening, Honest Coverage & Doc Sync

- [ ] 18. Sync `SPEC.md`, `CODEBASE_MAP.md`, `README.md`, `docs/WORKFLOW.md` & `docs/explorer.html` — Bring all human and agent docs into 100% alignment with the 11-skill, `PreToolUse`-enforced architecture.
  - **Suggested Model:** `Medium`
  - **Target files:** `SPEC.md`, `CODEBASE_MAP.md`, `README.md`, `docs/WORKFLOW.md`, `docs/explorer.html`
  - **Requirements:**
    - **`SPEC.md`:** Fix `:131` eager-loading reality (document the `cli/refs/` lazy-ref design), retire the completed milestone section (`:163-167`), document the 11-skill surface (`/audit security`, `cli/refs/tdd.md`), `COMPLETED-JOBS.md` + `Next Job #:` archive contract (never auto-read unless requested), `cli/worktree-hash.js`, `cli/tool-gate.js` (`PreToolUse`), 3-line temp file, `/inspect` in any Architect mode, and removal of `statusline.{ps1,sh}`.
    - **`CODEBASE_MAP.md`:** Fix `--agent` flags, update skill tree (11 skills + `cli/refs/`), add `worktree-hash.js` and `tool-gate.js`, remove `statusline.{ps1,sh}`.
    - **`README.md` & `docs/WORKFLOW.md`:** Update command tables & mode matrix (11 skills, `/inspect` in `[think]` or `[write]`), document `COMPLETED-JOBS.md` + `Next Job #:` (never auto-read unless requested), add explicit guidance to use plain `agy` for tiny fixes, and note honestly that the global hooks run a lightweight ~95 ms Node no-op check on plain `agy` while leaving behavior untouched.
    - **`docs/explorer.html`:** Update to 11 skills & new mode matrix, document `COMPLETED-JOBS.md` + `Next Job #:` archive flow (never auto-read unless requested), file `/debug` under Rescue Tab (not Architect), and remove external Google Fonts `<link>` tags (use system monospace stack) so it is truly 100% offline.
  - **Verify:** `node scripts/verify.js` + confirm zero stale references (`statusline.ps1`, `statusline.sh`, `/security`, `13 skills`, `fonts.googleapis.com`) via `grep`.