# brewjunk-skills

A lean, token-disciplined **Dual-CLI Software Engineering System** for **Gemini & Antigravity CLI** — featuring 13 strict-syntax skills, persistent `architect` / `builder` custom agents, locked `< ARCHITECT >` / `< BUILDER >` status line badges with live `Shift+Tab` mode tracking, and zero-token static pre-scans.

- **Tab 1 — `< ARCHITECT >` (`agy-arch`, defaults to `gemini-4-neon-high`, 100% Read-Only on App Code & Git):** Runs multi-turn Spec Workshops in `[think]` mode, runs pre-commit blind 2-axis inspections (`/inspect`), runs zero-token audits, owns `/state` resets, and switches to `[write]` via `Shift+Tab` only to write `SPEC.md`, `JOB-SHEET.md` (`/create-jobs`), or `< 45`-line work orders into `.agent/NEXT_TASK.md` (`/send-job`).
- **Tab 2 — `< BUILDER >` (`agy-build`, defaults to `gemini-helium-medium`, `[working]`, Stateless):** Reads **only** `AGENTS.md`, `.agent/NEXT_TASK.md`, and its `## Read ONLY` allowlist, implements (using vertical-slice TDD when requested), verifies, writes a `<= 12`-line receipt to `.agent/LAST_RESULT.md`, marks the job done on `JOB-SHEET.md` and commits/pushes via `/finish-job` on your cue, and `/clear`s every job.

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
1. Links all **13 strict-syntax skills** into `~/.gemini/skills/` (zero-admin Junctions on Windows, symlinks on macOS/Linux) and removes retired skills when `-CleanLegacy` / `--clean-legacy` is passed.
2. Links the **2 persistent custom agents** (`architect`, `builder`) into `~/.gemini/config/agents/`.
3. Installs the locked `< ARCHITECT >` / `< BUILDER >` **status line** and `PreInvocation` **mode gate** scripts (with live `[think]` / `[write]` / `[working]` mode display) and safely merges `settings.json` and `hooks.json` with `.bak` backups.
4. Creates `~/.gemini/MY_STYLE.md` (preserving any existing file) and ensures `.agent/` is globally gitignored (respecting any existing `core.excludesfile`).
5. Auto-wires `cli/profile-helpers.ps1` into your PowerShell `$PROFILE` (or `cli/profile-helpers.sh` into `~/.bashrc` / `~/.zshrc` on macOS/Linux) and prints the one-line reload command to unlock `agy-arch` (defaults to `gemini-4-neon-high`) and `agy-build` (defaults to `gemini-helium-medium`) — pass `--model` (`-m`) or `--mode` anytime to override on the fly. Plain `agy` remains completely untouched (vanilla Antigravity CLI with no BrewJunk badge or mode gate), while `agy-arch` and `agy-build` opt into the locked roles.

---

## The 13 Strict-Syntax Skills

Every skill validates its arguments before reading files or running shell commands. Invalid or missing arguments fail fast with `[ERROR]` and `Usage:`.

| Skill | Strict Syntax | Tab & Mode | Purpose |
| :--- | :--- | :--- | :--- |
| `/init-project` | `/init-project [refresh]` | Tab 1 (`[write]`) | 4-question stack bootstrapper + zero-token analyzer installer (`AGENTS.md`, `GEMINI.md`, `CODEBASE_MAP.md`, `.jscpd.json`). |
| `/spike` | `/spike <topic or question>` | Tab 1 (`[write]`) | Stack-agnostic pre-planning research spike: checks local manifests, verifies live docs/versions/limits, writes `< 60`-line `.agent/RESEARCH.md`. |
| `/spec` | `/spec <brainstorm \| update \| write> [topic]` | Tab 1 (`[think]` -> `[write]`) | Multi-turn Spec Workshop in `[think]` (zero writes; auto-reads `.agent/RESEARCH.md`), then `Shift+Tab` to `[write]` + `/spec write` -> `SPEC.md`. |
| `/create-jobs` | `/create-jobs [topic]` | Tab 1 (`[write]`) | Reads `SPEC.md` (and local context) and writes a clearly numbered Builder-sized checklist (`[ ]` / `[x]`) in `JOB-SHEET.md`. |
| `/send-job` | `/send-job [job#]` | Tab 1 (`[write]`) | Sends the next undone (`[ ]`) job from `JOB-SHEET.md` (or a specific `<job#>` like `/send-job 132`, or an `/inspect` fix), briefly inspects live hunks, and writes `< 45`-line `.agent/NEXT_TASK.md`. |
| `/inspect` | `/inspect` | Tab 1 (`[think]`) | Pre-commit blind 2-axis inspection (Standards first, then Spec) of Builder's uncommitted work + `.agent/LAST_RESULT.md`. |
| `/state` | `/state <save \| resume>` | Tab 1 (`[write]` save; `[think]`/`[write]` resume) | Architect-only session checkpoint (`.agent/STATE.md`) usable from any stage (~140k tokens, including brainstorming) with git drift check. |
| `/audit` | `/audit [dupes \| lint \| style]` | Tab 1 (`[write]`) | Zero-token pre-scan (`jscpd` + native linters) -> tiered `.agent/AUDIT_REPORT.md`. |
| `/security` | `/security [secrets \| deps]` | Tab 1 (`[write]`) | Zero-token secret/config triage + boundary inspection -> `.agent/SECURITY_AUDIT.md`. |
| `/build` | `/build [go]` | Tab 2 (`[working]`) | Stateless allowlist executor. Auto-invokes `/tdd` if `## TDD Seams` exists. Stops on 2 strikes or `pause`. Writes `.agent/LAST_RESULT.md`. |
| `/tdd` | `/tdd [target]` *(auto)* | Tab 2 (`[working]`) | Vertical-slice red -> green TDD at locked public seams with boundary fakes only. |
| `/finish-job` | `/finish-job [check \| release]` | Tab 2 (`[working]`) | Secret guard, smart verify (reuses fresh `PASS` receipt), marks job `[x]` on `JOB-SHEET.md`, Conventional Commit, push, release check, and `/clear` reminder. |
| `/debug` | `/debug <last \| <symptom>>` | Fresh High Tab | Repro-first root-cause rescue when Builder hits its 2-strike wall (`last` pulls `BLOCKED` error from `LAST_RESULT.md`). |

See `docs/WORKFLOW.md` for the daily workflow cheat sheet, or open `docs/explorer.html` in any browser for the interactive field guide.

---

## License

MIT
