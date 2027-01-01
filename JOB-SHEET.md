# JOB-SHEET.md — brewjunk-skills

Ordered Builder-sized checklist (`[ ]` pending / `[x]` completed) derived from `SPEC.md` (§4 Known Gaps & §6 Verification Standard).

- [x] 1. Linux/macOS installer parity (`install.sh`) — Copy `cli/statusline.js` & `cli/mode-gate.js`, safely merge `settings.json` (`statusLine`) and `hooks.json` (`brewjunk-mode-gate`) with `.bak` backups via built-in Node, and add `--skip-status-line` matching `install.ps1` (keep LF endings).
- [x] 2. POSIX Bash/Zsh tab launcher helpers (`cli/profile-helpers.sh`) — Implement `agy-arch` and `agy-build` for Bash/Zsh with `BREWJUNK_ROLE`/`BREWJUNK_TAB_ID`/`BREWJUNK_INIT_MODE`, default models, `--model`/`-m` override, and exit-trap cleanup; wire usage hints into `install.sh`, `README.md`, and `docs/WORKFLOW.md`.
- [x] 3. Zero-dependency repository verification suite — Add a single Node verification script checking all 13 `skills/*/SKILL.md` frontmatter & 50-char ASCII banners, Node/PowerShell/Bash syntax + LF endings, `statusline.*` & `mode-gate.js` role+mode smoke matrices, and isolated temp-HOME installer smoke checks.
- [ ] 4. Sync specs, maps, and field guide after parity — Update `SPEC.md`, `AGENTS.md`, `CODEBASE_MAP.md`, and `docs/explorer.html` so all docs reflect full Windows/Linux parity and the automated verify command.
