# AGENTS.md — brewjunk-skills

Follow `~/.gemini/MY_STYLE.md`.

## Stack & Guardrails
- **Stack:** Pure Markdown skills/agents, zero-dependency Node.js (`cli/statusline.js`, `cli/mode-gate.js`, `cli/tool-gate.js`, `cli/tool-gate-policy.js`, `cli/worktree-hash.js`, `cli/run-inspect.js`, `scripts/verify.js` — built-ins only), Windows PowerShell 5.1+ (`install.ps1`, `cli/profile-helpers.ps1`), POSIX Bash (`install.sh`, `cli/profile-helpers.sh`, LF line endings), static docs (`docs/`).
- **Zero heavy dependencies:** Never introduce npm runtime packages, bundlers, or background daemons.
- **Vanilla `agy` isolation:** When `BREWJUNK_ROLE` is unset, `statusline.*` and `mode-gate.js` must exit silently with zero side effects.
- **Uniform skill contract:** Every `skills/<name>/SKILL.md` keeps YAML frontmatter (`name`, `description`, `argument-hint` except `/inspect`, `disable-model-invocation: true`), one canonical 50-char ASCII banner (`=` borders, `-`-padded subtitle), and a compact fallback arg guard (`Args:`, `[ERROR]`, `Usage:`).
- **Windows safety:** Always remove NTFS junctions via reparse-point-safe `Remove-TargetSafely` (never recurse into junction targets); preserve existing `MY_STYLE.md`, `settings.json`, and `hooks.json` (`.bak` backups, UTF-8 no BOM).
- **Role boundaries:** Architect never edits app code, runs builds/tests, or mutates Git. Builder edits only its `.agent/NEXT_TASK.md` allowlist and never runs `/state`.

## Verification Commands
- **Targeted syntax check (single edited file):**
  - JS: `node --check cli/<file>.js` (or `node --check scripts/verify.js`)
  - PowerShell: `[void][System.Management.Automation.Language.Parser]::ParseFile((Resolve-Path '<file>.ps1'), [ref]$null, [ref]$e); if ($e) { $e; exit 1 }`
  - Bash: `bash -n <file>.sh`
- **Full verify (primary):**
  - `node scripts/verify.js` (4-group suite: skills/agents frontmatter & 50-char banners, JS/PS/Bash syntax & LF, runtime role+mode matrix, isolated Windows/Bash installer smoke tests)
- **Zero-token static audit:**
  - Duplication: `jscpd .` (uses `.jscpd.json`)
  - JS lint: `biome check cli/ scripts/`
  - Optional linters (once installed): `Invoke-ScriptAnalyzer -Path install.ps1,cli` and `shellcheck install.sh cli/profile-helpers.sh`
- **TDD policy:** Optional; `/build` auto-reads `cli/refs/tdd.md` when `## TDD Seams` is present (e.g., `cli/mode-gate.js`, `cli/statusline.*`, or new verification harnesses).

## `.agent/` Relay Contract (Gitignored)
- `.agent/RESEARCH.md` (`< 60` lines): `/spike` brief
- `.agent/NEXT_TASK.md` (`< 45` lines): Architect -> Builder work order + `## Read ONLY` allowlist
- `.agent/LAST_RESULT.md` (`<= 12` lines): Builder receipt (`RUNNING`, `PASS`, `BLOCKED`, `PAUSED`)
- `.agent/LAST_INSPECT.md`: bounded auto-inspect report (`PASS`, `FIX`, `CAP`, `STALL`, `ERROR`)
- `.agent/INSPECT_STATE.json`: deterministic 2-pass counter (`{ job, baseCommit, attempts, lastHash }`)
- `.agent/STATE.md` (`< 40` lines): Architect-only session checkpoint across `/clear`
- `.agent/AUDIT_REPORT.md` & `.agent/SECURITY_AUDIT.md`: zero-token audit outputs
