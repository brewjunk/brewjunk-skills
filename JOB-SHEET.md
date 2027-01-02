# JOB-SHEET.md — brewjunk-skills

Next Job #: 19

Ordered Builder-sized checklist (`[ ]` pending) derived from `SPEC.md` and `.agent/OPUS_AUDIT.md`. Completed jobs are archived to `COMPLETED-JOBS.md`.

## Wave 3 — Installer Hardening, Honest Coverage & Doc Sync

- [ ] 17. Harden `install.ps1` & `install.sh` and add Junction/symlink/`-CleanLegacy` tests to `scripts/verify.js` — Protect existing user setups and test the real default install mode.
  - **Suggested Model:** `High`
  - **Target files:** `install.ps1`, `install.sh`, `scripts/verify.js`
  - **Requirements:**
    - **Back up colliding user skills/agents (`H6`):** If a target dir exists, is a real directory (NOT a junction/symlink), and does NOT contain `.brewjunk-managed`, rename it to `<name>.bak-<YYYYMMDD-HHMMSS>` and print a warning instead of deleting it. Write `.brewjunk-managed` inside copied dirs.
    - **Preserve original `.bak` (`M8`):** Never overwrite an existing `settings.json.bak` or `hooks.json.bak` on reinstalls.
    - **Preserve custom `statusLine` (`M8`):** If `settings.json` has an existing non-BrewJunk `statusLine`, warn clearly and save it to `statusLine.previous` (or skip overwriting unless forced) so plain `agy` setups aren't silently broken.
    - **Honor existing `~/.config/git/ignore` (`M8`):** When `core.excludesfile` is unset and `~/.config/git/ignore` exists, append `.agent/` there instead of setting `core.excludesfile` to `~/.gitignore_global`.
    - **UTF-16 `$PROFILE` safety (`M8`, `install.ps1`):** Detect BOM (`FF FE` / `FE FF` / `EF BB BF`) and read/append `$PROFILE` using its original encoding so UTF-16 profiles aren't corrupted.
    - **Repo-move profile update (`M8`):** If `$PROFILE` / `.bashrc` / `.zshrc` already references `profile-helpers.{ps1,sh}` with a different path, replace that line with the current repo path instead of skipping.
    - **Honest `scripts/verify.js` Group 4 tests (`M9`):**
      - Test `install.ps1 -Mode Junction -CleanLegacy` (on Windows) and `install.sh symlink --clean-legacy` (on Bash) against an isolated temp copy of the repo, including dangling-junction reinstall survival (all source skills intact).
      - Test H6 (real custom skill dir backed up to `.bak-*`), M8 (original `.bak` kept on 2nd run, existing `~/.config/git/ignore` used without setting `core.excludesfile`, UTF-16 `$PROFILE` preserved intact, moved repo updates profile path).
  - **Guardrails:** Keep strict CRLF on `.ps1` and LF on `.sh`/`.js`; never require Admin/Developer Mode on Windows (directory Junctions only, never file symlinks).
  - **Verify:** `.\install.ps1 -CleanLegacy` + `node scripts/verify.js` + `biome check cli/ scripts/`.

- [ ] 18. Sync `SPEC.md`, `CODEBASE_MAP.md`, `README.md`, `docs/WORKFLOW.md` & `docs/explorer.html` — Bring all human and agent docs into 100% alignment with the 11-skill, `PreToolUse`-enforced architecture.
  - **Suggested Model:** `Medium`
  - **Target files:** `SPEC.md`, `CODEBASE_MAP.md`, `README.md`, `docs/WORKFLOW.md`, `docs/explorer.html`
  - **Requirements:**
    - **`SPEC.md`:** Fix `:131` eager-loading reality (document the `cli/refs/` lazy-ref design), retire the completed milestone section (`:163-167`), document the 11-skill surface (`/audit security`, `cli/refs/tdd.md`), `COMPLETED-JOBS.md` + `Next Job #:` archive contract (never auto-read unless requested), `cli/worktree-hash.js`, `cli/tool-gate.js` (`PreToolUse`), 3-line temp file, `/inspect` in any Architect mode, and removal of `statusline.{ps1,sh}`.
    - **`CODEBASE_MAP.md`:** Fix `--agent` flags, update skill tree (11 skills + `cli/refs/`), add `worktree-hash.js` and `tool-gate.js`, remove `statusline.{ps1,sh}`.
    - **`README.md` & `docs/WORKFLOW.md`:** Update command tables & mode matrix (11 skills, `/inspect` in `[think]` or `[write]`), document `COMPLETED-JOBS.md` + `Next Job #:` (never auto-read unless requested), add explicit guidance to use plain `agy` for tiny fixes, and note honestly that the global hooks run a lightweight ~95 ms Node no-op check on plain `agy` while leaving behavior untouched.
    - **`docs/explorer.html`:** Update to 11 skills & new mode matrix, document `COMPLETED-JOBS.md` + `Next Job #:` archive flow (never auto-read unless requested), file `/debug` under Rescue Tab (not Architect), and remove external Google Fonts `<link>` tags (use system monospace stack) so it is truly 100% offline.
  - **Verify:** `node scripts/verify.js` + confirm zero stale references (`statusline.ps1`, `statusline.sh`, `/security`, `13 skills`, `fonts.googleapis.com`) via `grep`.