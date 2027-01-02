# JOB-SHEET.md — brewjunk-skills

Next Job #: 19

Ordered Builder-sized checklist (`[ ]` pending) derived from `SPEC.md` and `.agent/OPUS_AUDIT.md`. Completed jobs are archived to `COMPLETED-JOBS.md`.

## Wave 1 — Test Isolation, Canonical CLI Path & Relay Integrity

- [x] ~~10. Fix `scripts/verify.js` env-var isolation, Git Bash path parity, `node:` imports & `biome.json` — Prevent Builder tabs from failing their own test suite, fix Git Bash path checks, and make `biome check` green without over-splitting `verify.js`.~~
  - **Suggested Model:** `Medium`
  - **Target files:** `scripts/verify.js`, `cli/mode-gate.js`, `cli/statusline.js`, `biome.json` (new)
  - **Requirements:**
    - Add a `cleanChildEnv(overrides)` helper in `scripts/verify.js` that strips `BREWJUNK_ROLE`, `BREWJUNK_TAB_ID`, `BREWJUNK_INIT_MODE`, and `BREWJUNK_MODEL` before applying overrides; use it in `runNode` and all `profile-helpers.*` / installer `spawnSync` checks so running `node scripts/verify.js` inside `agy-build` never fails on inherited `BREWJUNK_*` env vars.
    - Fix the `install.sh` smoke test in `scripts/verify.js` so path assertions (`settings.json` / `hooks.json` paths) pass under both WSL and Git Bash (normalize MSYS `/tmp/...` vs Windows `C:/...` paths or compare the resolved path written by Node inside bash).
    - Adopt `node:` built-in specifiers (`node:assert`, `node:child_process`, `node:fs`, `node:os`, `node:path`) across `cli/mode-gate.js`, `cli/statusline.js`, and `scripts/verify.js`, and update `BUILTINS` in `scripts/verify.js` to accept `node:` specifiers (include `node:crypto` for Job 11).
    - Add minimal `biome.json` (2-space indent, single quotes, `noRedundantUseStrict: "off"`) so `biome check cli/ scripts/` exits 0.
  - **Guardrails:** Do NOT split `scripts/verify.js` into 50-line sub-functions; keep strict LF endings on all JS/JSON files; keep zero external dependencies.
  - **Verify:** `node scripts/verify.js` (also verify with `BREWJUNK_ROLE=BUILDER` set) + `biome check cli/ scripts/`.

- [x] ~~11. Add deterministic `cli/worktree-hash.js` & adopt canonical `~/.gemini/antigravity-cli/brewjunk/` install path — Close the stale `PASS` reuse hole and eliminate CLI script version skew upfront so all subsequent jobs use one stable path.~~
  - **Suggested Model:** `Medium`
  - **Target files:** `cli/worktree-hash.js` (new), `install.ps1`, `install.sh`, `scripts/verify.js`
  - **Requirements:**
    - Create zero-dependency `cli/worktree-hash.js` (`#!/usr/bin/env node`, `'use strict'`, LF endings, `node:` built-ins only: `node:child_process`, `node:crypto`, `node:fs`, `node:path`).
    - Compute a deterministic SHA-256 hex digest (first 16 hex chars) over:
      1. `git rev-parse --verify HEAD` -> if `HEAD` exists, hash `<sha>` + `git diff HEAD -- . ':(exclude).agent' ':(exclude)SPEC.md' ':(exclude)JOB-SHEET.md' ':(exclude)COMPLETED-JOBS.md' ':(exclude)TASKS.md'`.
      2. **Unborn-repo fallback (`NO_HEAD`):** if `HEAD` does not exist yet, hash `NO_HEAD` + `git diff --cached -- . ':(exclude).agent' ':(exclude)SPEC.md' ':(exclude)JOB-SHEET.md' ':(exclude)COMPLETED-JOBS.md' ':(exclude)TASKS.md'` + `git diff -- . ':(exclude).agent' ':(exclude)SPEC.md' ':(exclude)JOB-SHEET.md' ':(exclude)COMPLETED-JOBS.md' ':(exclude)TASKS.md'` (never fail with exit 128 on an unborn repo).
      3. Sorted untracked files from `git ls-files --others --exclude-standard`, excluding `.agent/` (and `.agent` prefix), `SPEC.md`, `JOB-SHEET.md`, `COMPLETED-JOBS.md`, and `TASKS.md`: hash each normalized POSIX path + `\0` + raw file bytes.
    - Print `<hash>\n` to stdout and exit 0; exit non-zero with a clear stderr message if run outside a Git repo.
    - Update `install.ps1` and `install.sh` to install `cli/` as `~/.gemini/antigravity-cli/brewjunk` (zero-admin NTFS Junction on Windows / symlink on Linux/macOS in default mode; recursive copy in Copy mode), point `settings.json` (`statusLine`) and `hooks.json` (`PreInvocation`) to `brewjunk/statusline.js` and `brewjunk/mode-gate.js`, and remove legacy flat copies (`statusline.js`, `mode-gate.js`, `statusline.ps1`, `statusline.sh`) from `~/.gemini/antigravity-cli/` if present.
    - Update `scripts/verify.js` Group 4 path assertions for `brewjunk/` and add Group 3 tests for `cli/worktree-hash.js`.
  - **TDD Seams:** Temp Git repo tests in `scripts/verify.js` Group 3 asserting: (1) unborn repo (`NO_HEAD`) succeeds and hashes staged + unstaged + untracked files, (2) identical hash on repeat runs, (3) tracked edit changes hash, (4) new untracked source file changes hash, (5) editing `.agent/LAST_RESULT.md`, `JOB-SHEET.md`, `COMPLETED-JOBS.md`, or `SPEC.md` does NOT change hash.
  - **Verify:** `node --check cli/worktree-hash.js` + `node scripts/verify.js` + `biome check cli/ scripts/`.

## Wave 2 — Hard Enforcement (`PreToolUse`, Upgraded `mode-gate.js` & `statusline.js`) & Token Diet

- [ ] 14. Build `PreToolUse` enforcement gate (`cli/tool-gate.js`) with Architect allowlist, `[think]` lockdown, Git/shell-mutator block & unbypassable secret scanner — Enforce role boundaries and secret safety deterministically in code instead of Markdown prompts.
  - **Prerequisite (Architect/Human live probe BEFORE `/send-job 14`):** Capture one live `PreToolUse` JSON payload from `agy` to confirm exact `toolCall.name` strings (`write_file`, `edit_file`, `run_command`, etc.), file-path/command argument keys, matcher syntax, AND required allow output (`{"decision":"allow"}` vs `{}`); embed those exact keys in `.agent/NEXT_TASK.md`.
  - **Suggested Model:** `High`
  - **Target files:** `cli/tool-gate.js` (new), `install.ps1`, `install.sh`, `scripts/verify.js`
  - **Requirements:**
    - Create zero-dependency `cli/tool-gate.js` (`#!/usr/bin/env node`, `'use strict'`, LF endings, `node:` built-ins only):
      - Emit probe-verified pass-through JSON (`{"decision":"allow"}\n`, code 0 — or `{}\n` only if probe confirms `{}` is accepted) when `BREWJUNK_ROLE` is unset/invalid (plain `agy` untouched) or stdin is unreadable/malformed.
      - Resolve relative paths safely against `cwd` (handling Windows `\` and POSIX `/` and rejecting `..` escapes outside repo root for allowlist checks). Resolve the `/plan` artifact root (`path.join(os.homedir(), '.gemini', 'antigravity-cli', 'brain')`) via `os.homedir()` and reject `..` path escapes outside `brain/`.
      - **Architect (`ARCHITECT`):**
        - **Enforce `[think]` mode:** Read line 1 of `<tmpdir>/brewjunk-mode-<BREWJUNK_TAB_ID>.txt` (same fail-open helper as `mode-gate.js`: missing/empty/unreadable -> unknown mode, falls through to allowlist). When live mode is `plan` (`[think]`), deny (`{"decision":"deny","reason":"..."}`) **ALL** workspace `write_file` and `edit_file` calls (even `.agent/*` and `SPEC.md`)—so text bypasses like `"ok /send-job 4"` in `[think]` cannot write anything (exempt only resolved `~/.gemini/antigravity-cli/brain/` for `/plan` artifacts).
        - **Write allowlist (`[write]` / unknown mode):** Deny (`{"decision":"deny","reason":"..."}`) write/edit tool calls unless the target file is in the Architect allowlist: `SPEC.md`, `JOB-SHEET.md`, `COMPLETED-JOBS.md`, `TASKS.md`, `AGENTS.md`, `GEMINI.md`, `CODEBASE_MAP.md`, `.jscpd.json`, inside `.agent/`, or inside resolved `~/.gemini/antigravity-cli/brain/`.
        - **Deny Git writes in `run_command`:** Block Git mutators (accounting for optional global flags like `-C <dir>`, `-c k=v`, `--git-dir=...`): `add`, `commit`, `push`, `reset`, `checkout`, `switch`, `rebase`, `merge`, `tag`, `stash`, `cherry-pick`, `revert`, `rm`, `mv`, `clean`, and destructive `branch` flags (`-d`, `-D`, `-m`, `-M`).
        - **Deny shell file-mutators in `run_command`:** Strip harmless null/fd redirects (`2>$null`, `2>/dev/null`, `2>&1`, `1>&2`) and arrows (`->`, `=>`), then deny file redirection (`>`, `>>`) and shell mutation patterns: `| tee` (or command-start `tee`), `sed -i`, PowerShell mutators case-insensitively (`Set-Content`, `Out-File`, `Add-Content`, `Clear-Content`, `New-Item`, `Remove-Item`, `Move-Item`, `Copy-Item`, `Rename-Item`), POSIX file mutators matched on command/word boundaries so substrings like `format`/`dump` never false-positive (`rm`, `mv`, `cp`), and inline execution (`node -e`/`--eval`, `python -c`/`python3 -c`).
      - **Builder (`BUILDER`):**
        - Deny write/edit tool calls targeting `SPEC.md` or `.agent/STATE.md`.
        - Deny `run_command` matching force-push (`git push` with `--force`, `-f`, or `--force-with-lease`).
        - **Unbypassable staged secret scan on `git commit`:**
          - Deny chained `git add` + `git commit` in a single command (`&&`, `||`, `;`, newline) AND deny `git commit -a` / `--all` (tell Builder to stage files in a separate command first so staged diffs can be scanned cleanly).
          - On `git commit`, scan `git diff --cached` (plus `gitleaks protect --staged --no-banner` if `gitleaks` is on `PATH`) against high-confidence secret patterns (PEM private keys, AWS `AKIA[0-9A-Z]{16}`, GitHub `gh[pousr]_`/`github_pat_`, Stripe `sk_live_`, Slack `xox[baprs]-`, Google `AIza[0-9A-Za-z_-]{35}`, hardcoded credential assignments) and deny with a redacted `file:line` message (NEVER echo the raw secret).
    - Wire `PreToolUse` into `install.ps1` and `install.sh` under `hooks.json` pointing to `brewjunk/tool-gate.js` using Antigravity's `{ "matcher": "<write|edit|run_command regex>", "hooks": [{ "type": "command", "command": "node \"...\"", "timeout": 5 }] }` wrapper schema. **NEVER use `"*"` matcher**.
  - **TDD Seams:** `scripts/verify.js` Group 3 tests covering: vanilla pass-through; Architect `[think]` (`plan`) denies `.agent/NEXT_TASK.md` & `SPEC.md` (while missing mode file fails open and resolved `brain/` artifact is allowed, `brain/../escape.txt` denied); Architect `[write]` denies code edit and allows `.agent/NEXT_TASK.md`; Architect `run_command` denies `git commit`, `git -C . add`, shell redirects (`>`, `>>`, `| tee`), `sed -i`, PowerShell mutators (`Set-Content`, `Out-File`, `Add-Content`, `New-Item`, `Remove-Item`), boundary `rm`/`mv`/`cp`, `node -e`, and `python -c` while allowing null/fd redirects (`2>$null`, `2>/dev/null`, `2>&1`) and substrings (`format`, `dump`); Builder denies `SPEC.md` & `.agent/STATE.md`, `git push --force`, chained `git add . && git commit`, `git commit -am`, and staged secret commit (secret redacted in reason) using a temp Git repo.
  - **Verify:** `node --check cli/tool-gate.js` + `node scripts/verify.js` + `biome check cli/ scripts/`.

- [ ] 15. Upgrade `cli/mode-gate.js` (11-skill command surface, fail-open mode, `/inspect` in any Architect mode, deterministic arg & model checks) — Lock final 11-skill grammar (`/security` folded into `/audit`, `/tdd` moved to reference), eliminate mode-file lockouts, fix `/spec` Builder leak, and cut ~4 `Shift+Tab` presses per job.
  - **Prerequisite (Architect/Human live probe with Job 14):** Confirm whether `PreInvocation` stdin JSON exposes `modelName`, `thinking_level`, and `cwd`; fall back cleanly to lines 2–3 of `brewjunk-mode-<tabId>.txt` and `BREWJUNK_MODEL`.
  - **Suggested Model:** `High`
  - **Target files:** `cli/mode-gate.js`, `skills/build/SKILL.md`, `agents/architect/agent.md`, `scripts/verify.js`
  - **Requirements:**
    - **11-skill routing:** Remove `/security` and `/tdd` from `mode-gate.js` routing (expand `/audit` allowed args to `[dupes | lint | style | security]`).
    - **Fail-open on unknown mode:** If `brewjunk-mode-<tabId>.txt` is missing/empty/unreadable, enforce **role only** (do not falsely lock Architect into `[think]` when the mode file is absent). Update any conflicting Group 3 assertions in `scripts/verify.js`.
    - **Fix `/spec` Builder leak:** Route bare `/spec` or unknown `/spec <subcmd>` to `ARCH_ANY` so Builder tabs always block `/spec` instead of falling through to `allow()`.
    - **Allow `/inspect` in any Architect mode (`ARCH_ANY`):** Now that `cli/tool-gate.js` enforces Architect's read-only code/Git boundary, allow `/inspect` in `[think]` or `[write]` to cut ~4 `Shift+Tab` flips per job.
    - **Deterministic argument grammar validation:** Validate arguments for all 11 BrewJunk slash commands (`/audit`, `/build`, `/create-jobs`, `/finish-job`, `/init-project`, `/inspect`, `/send-job`, `/spec`, `/spike`, `/state`; `/debug` stays allowed in any role) right after role/mode checks; on invalid args, terminate cleanly via `injectSteps` with the exact `[ERROR]` + `Usage:` message at zero tokens.
    - **Deterministic `/build` model-tier check:** On `/build` or `/build go` (unless `--force` is passed via `/build --force` or `/build go --force`), read `## Suggested Model` from `<cwd>/.agent/NEXT_TASK.md` and compare against active tier (`High`/`Medium`/`Low`, normalized from `PreInvocation` `modelName`/tier -> temp file lines 2–3 -> `BREWJUNK_MODEL`). Block ONLY when active tier is strictly weaker than suggested (never block equal/stronger or unknown; allow `--force` to bypass). Update `skills/build/SKILL.md` (`argument-hint: "[go] [--force]"`, remove prose tier-check step) and `scripts/verify.js` Group 1 (`build` contract only; keep `13 skills` count intact until Job 16).
  - **TDD Seams:** `scripts/verify.js` Group 3 matrix for: missing mode file allows Architect `/send-job` (still blocks Builder), bare `/spec` blocked in Builder, `/inspect` allowed in Architect `[write]`, `/audit security` allowed in Architect `[write]`, invalid arg syntax blocked for `/spec`, `/state`, `/build foo`, `/inspect extra`, `/send-job --bad`, and weaker-model `/build` blocked while equal/stronger-model `/build` and `/build --force` / `/build go --force` allowed.
  - **Verify:** `node scripts/verify.js` + `biome check cli/ scripts/`.

- [ ] 16. Consolidate to 11 skills, fix instruction contradictions & apply Architect-only lazy-ref token diet — Merge `/security` into `/audit`, move `/tdd` to `cli/refs/tdd.md`, trim skill bloat, and offload the 8 Architect-only skill bodies to `cli/refs/` for guaranteed 0-token startup in Builder.
  - **Suggested Model:** `Medium`
  - **Target files:** `AGENTS.md`, `agents/architect/agent.md`, `agents/builder/agent.md`, `skills/*/SKILL.md`, `cli/refs/*.md` (new), `install.ps1`, `install.sh`, `scripts/verify.js`; DELETE `skills/security/` and `skills/tdd/`
  - **Requirements:**
    - **Resolve instruction contradictions (`M4`):**
      - Update `AGENTS.md:3` to `Follow ~/.gemini/MY_STYLE.md. (Architect: also follow SPEC.md.)` so stateless Builder skips the 24.7 KB `SPEC.md`.
      - List Builder's actual file exceptions (`CODEBASE_MAP.md`, `JOB-SHEET.md`, `COMPLETED-JOBS.md`/`TASKS.md`, `~/.gemini/antigravity-cli/brewjunk/refs/tdd.md`) once in `agents/builder/agent.md` (keep `"$HOME/..."` for shell commands like `node "$HOME/..."` for PowerShell 5.1 compatibility).
      - Clarify in `agents/architect/agent.md` that read-only static analyzers (`jscpd`, `biome`, `ruff`, `clippy`, `lintDebug`, etc.) are allowed during `/audit`.
    - **Consolidate 13 -> 11 skills:**
      - Fold `skills/security/SKILL.md` into `skills/audit/` as `/audit security` (writing `.agent/SECURITY_AUDIT.md`, keeping redaction & severity rules intact), and delete `skills/security/`.
      - Move `skills/tdd/SKILL.md` workflow rules into `cli/refs/tdd.md`, update `skills/build/SKILL.md` to read `~/.gemini/antigravity-cli/brewjunk/refs/tdd.md` when `## TDD Seams` exists (keep `"$HOME/..."` in shell commands), and delete `skills/tdd/`.
      - Add `security` and `tdd` to the `$legacy` / `LEGACY_SKILLS` arrays in `install.ps1` and `install.sh` so `-CleanLegacy` / `--clean-legacy` cleans them up cleanly.
    - **Trim universal skill bloat:**
      - Remove the duplicate second ASCII banner in every remaining `SKILL.md` (keep 1 canonical 50-char banner).
      - Replace verbose 15–20 line Step 0 blocks with a compact 2-line fallback guard (`Args: <grammar>. If invalid, print banner + [ERROR] + Usage and stop.`) since `mode-gate.js` enforces grammar in `agy-arch`/`agy-build`, while the 2-line guard preserves safety for `/debug` and plain `agy`.
    - **Asymmetric Architect-only lazy refs (zero eager-load risk):**
      - Move the detailed workflow bodies of the **8 Architect-only skills** (`init-project`, `spike`, `spec`, `create-jobs`, `send-job`, `inspect`, `state`, `audit`) into `cli/refs/<name>.md` (linked via `~/.gemini/antigravity-cli/brewjunk/refs/<name>.md`, outside `~/.gemini/skills/` so `agy` never eager-loads them). Keep each Architect `SKILL.md` as a ~10-line stub pointing to `~/.gemini/antigravity-cli/brewjunk/refs/<name>.md` for `read_file` instructions (and keeping `"$HOME/..."` inside any shell commands).
      - Keep Builder's skills (`build`, `finish-job`, `debug`) inline so Builder pays zero extra read round-trips while dropping ~7.5k–10k startup tokens on every `/clear`.
    - Update `scripts/verify.js` Group 1 checks for 11 skills, the leaner banner & Step 0 guard, and assert every Architect stub points to an existing `cli/refs/<name>.md` (plus `cli/refs/tdd.md`).
  - **Verify:** `node scripts/verify.js` + report before/after total character count across `skills/*/SKILL.md`.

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