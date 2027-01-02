# brewjunk-skills

A lean, token-disciplined **Dual-CLI Software Engineering System** for **Gemini & Antigravity CLI** — featuring 11 strict-syntax skills with lazy-loaded `cli/refs/`, 3 custom agents (`architect`, `builder`, `inspector`), locked `< ARCHITECT >` / `< BUILDER >` status line badges with live `Shift+Tab` mode tracking, `PreToolUse` enforcement, bounded 2-pass auto-inspect, and zero-token static pre-scans.

- **Tab 1 — `< ARCHITECT >` (`agy-arch`, defaults to `gemini-4-neon-high`, 100% Read-Only on App Code & Git):** Runs multi-turn Spec Workshops in `[think]` mode, runs optional manual pre-commit blind 2-axis inspections (`/inspect` in `[think]` or `[write]`), runs zero-token audits (incl. security), owns `/state` resets, and switches to `[write]` via `Shift+Tab` only to write `SPEC.md`, `JOB-SHEET.md` (`/create-jobs`), or `< 45`-line work orders into `.agent/NEXT_TASK.md` (`/send-job`).
- **Tab 2 — `< BUILDER >` (`agy-build`, defaults to `gemini-helium-medium`, `[working]`, Stateless):** Reads **only** `AGENTS.md`, `.agent/NEXT_TASK.md`, and its `## Read ONLY` allowlist, implements (auto-reading `cli/refs/tdd.md` when `## TDD Seams` exists), verifies, runs bounded 2-pass auto-inspect (`cli/run-inspect.js`, unless `--no-inspect`), writes a `<= 12`-line receipt with `Worktree Hash:` and `Inspect:` to `.agent/LAST_RESULT.md`, archives completed jobs from `JOB-SHEET.md` to `COMPLETED-JOBS.md` and commits/pushes via `/finish-job` on your cue, and `/clear`s every job.
- **Plain `agy` (Tiny / Quick Fixes):** Use plain `agy` directly for one-line tweaks or quick questions when dual-tab handoff overhead isn't needed. Global hooks run a lightweight ~95 ms Node no-op check on plain `agy` while leaving behavior completely untouched.

---

## Quick Start (60 Seconds)

**Windows (PowerShell):**
```powershell
git clone https://github.com/<your-username>/brewjunk-skills.git
cd brewjunk-skills
.\install.ps1 -CleanLegacy
```

**macOS / Linux:**
```bash
git clone https://github.com/<your-username>/brewjunk-skills.git
cd brewjunk-skills
./install.sh --clean-legacy
```

What the installer sets up:
1. Links all **11 strict-syntax skills** into `~/.gemini/skills/` (zero-admin Junctions on Windows, symlinks on macOS/Linux) and removes retired skills when `-CleanLegacy` / `--clean-legacy` is passed.
2. Links the **3 custom agents** (`architect`, `builder`, `inspector`) into `~/.gemini/config/agents/`.
3. Installs runtime scripts and `cli/refs/` into `~/.gemini/antigravity-cli/brewjunk/` (`statusline.js`, `mode-gate.js`, `tool-gate.js` + helpers, `worktree-hash.js`, `run-inspect.js`, and 9 lazy refs) and safely merges `settings.json` and `hooks.json` (`PreInvocation` + `PreToolUse`) with immutable `.bak` backups.
4. Creates `~/.gemini/MY_STYLE.md` (preserving any existing file) and ensures `.agent/` is globally gitignored (respecting any existing `core.excludesfile` or `~/.config/git/ignore`).
5. Auto-wires `cli/profile-helpers.ps1` into your PowerShell `$PROFILE` (or `cli/profile-helpers.sh` into `~/.bashrc` / `~/.zshrc` on macOS/Linux) and prints the one-line reload command to unlock `agy-arch` (defaults to `gemini-4-neon-high`) and `agy-build` (defaults to `gemini-helium-medium`) — pass `--model` (`-m`) or `--mode` anytime to override on the fly. Plain `agy` stays untouched (global hooks run a lightweight ~95 ms Node no-op check with zero badge or gate side effects), while `agy-arch` and `agy-build` opt into the locked roles.

---

## The 11 Strict-Syntax Skills

Every skill validates its arguments before reading files or running shell commands. Invalid or missing arguments fail fast with `[ERROR]` and `Usage:`.

| Skill | Strict Syntax | Tab & Mode | Purpose |
| :--- | :--- | :--- | :--- |
| `/init-project` | `/init-project [refresh]` | Tab 1 (`[write]`) | 4-question stack bootstrapper + zero-token analyzer installer (`AGENTS.md`, `GEMINI.md`, `CODEBASE_MAP.md`, `JOB-SHEET.md`, `.jscpd.json`). |
| `/spike` | `/spike <topic or question>` | Tab 1 (`[write]`) | Stack-agnostic pre-planning research spike: checks local manifests, verifies live docs/versions/limits, writes `< 60`-line `.agent/RESEARCH.md`. |
| `/spec` | `/spec <brainstorm \| update \| write> [topic]` | Tab 1 (`[think]` -> `[write]`) | Multi-turn Spec Workshop in `[think]` (zero writes; auto-reads `.agent/RESEARCH.md`), then `Shift+Tab` to `[write]` + `/spec write` -> `SPEC.md`. |
| `/create-jobs` | `/create-jobs [topic]` | Tab 1 (`[write]`) | Reads `SPEC.md` (and local context) and writes a clearly numbered Builder-sized checklist (`[ ]`) with `Next Job #:` in `JOB-SHEET.md`. |
| `/send-job` | `/send-job [job#]` | Tab 1 (`[write]`) | Sends the next undone (`[ ]`) job from `JOB-SHEET.md` (or a specific `<job#>` like `/send-job 132`, or an `/inspect` fix), briefly inspects live hunks, and writes `< 45`-line `.agent/NEXT_TASK.md`. |
| `/inspect` | `/inspect` | Tab 1 (`[think]` or `[write]`) | Optional manual blind 2-axis inspection (Standards first, then Spec) of Builder's uncommitted work + `.agent/LAST_RESULT.md` — second opinion or fallback after `--no-inspect` / `CAP` / `STALL` / `ERROR`. |
| `/state` | `/state <save \| resume>` | Tab 1 (`[write]` save; `[think]`/`[write]` resume) | Architect-only session checkpoint (`.agent/STATE.md`) usable from any stage (~140k tokens, including brainstorming) with git drift check. |
| `/audit` | `/audit [dupes \| lint \| style \| security]` | Tab 1 (`[write]`) | Zero-token hygiene & security pre-scan (`jscpd`, native linters, secret/config triage) -> `.agent/AUDIT_REPORT.md` / `.agent/SECURITY_AUDIT.md`. |
| `/build` | `/build [go] [--force] [--no-inspect]` | Tab 2 (`[working]`) | Stateless allowlist executor. Auto-reads `cli/refs/tdd.md` when `## TDD Seams` exists. Runs bounded 2-pass auto-inspect (`cli/run-inspect.js`, default `claude-opus-5-5-medium`) unless `--no-inspect`. Stops on 2 strikes or `pause`. Writes `.agent/LAST_RESULT.md` with `Worktree Hash:` and `Inspect:`. |
| `/finish-job` | `/finish-job [check \| release]` | Tab 2 (`[working]`) | Secret guard, smart verify (reuses fresh `PASS` receipt when hash matches), gates on matching `.agent/LAST_INSPECT.md` (`FIX`/`ERROR`/`CAP`/`STALL` open findings), archives job from `JOB-SHEET.md` to `COMPLETED-JOBS.md` (never auto-read unless requested), Conventional Commit, push, deletes `.agent/NEXT_TASK.md` and `.agent/INSPECT_STATE.json` post-commit, and `/clear` reminder. |
| `/debug` | `/debug <last \| <symptom>>` | Rescue Tab (Fresh High) | Repro-first root-cause rescue when Builder hits its 2-strike wall (`last` pulls `BLOCKED` error from `LAST_RESULT.md`). |

See `docs/WORKFLOW.md` for the daily workflow cheat sheet, or open `docs/explorer.html` in any browser for the interactive field guide.

---

## License

MIT
