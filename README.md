# brewjunk-skills

A lean, token-disciplined **Dual-CLI Software Engineering System** for **Gemini & Antigravity CLI** - featuring strict command syntax gates, persistent `architect` / `builder` custom agents, a live `< ARCHITECT >` / `< BUILDER >` status line badge, and zero-token static pre-scans.

- **Tab 1 - `< ARCHITECT >` (`High` model, Read-Only):** Plans architecture, scopes specs, reviews diffs, runs zero-token audits, owns `/state` resets, and writes tight `< 45`-line execution briefs to `.agent/NEXT_TASK.md`.
- **Tab 2 - `< BUILDER >` (`Medium`/`Low` model, Stateless):** Reads **only** the allowlisted files in `.agent/NEXT_TASK.md`, implements (using vertical-slice TDD when requested), verifies, writes a `<= 12`-line receipt to `.agent/LAST_RESULT.md`, ships via `/ship`, and `/clear`s every task.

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
chmod +x install.sh && ./install.sh
```

What the installer sets up:
1. Links all **11 strict-syntax skills** into `~/.gemini/skills/` (zero-admin Junctions on Windows, symlinks on macOS/Linux).
2. Links the **2 persistent custom agents** (`architect`, `builder`) into `~/.gemini/config/agents/`.
3. Installs the live `< ARCHITECT >` / `< BUILDER >` **status line** script and safely merges `statusLine` into `~/.gemini/antigravity-cli/settings.json` (with `.bak` backup).
4. Creates `~/.gemini/MY_STYLE.md` (preserving any existing file) and ensures `~/.gitignore_global` ignores `.agent/`.

Optional: dot-source `cli/profile-helpers.ps1` in your PowerShell `$PROFILE` to unlock `agy-arch` and `agy-build` one-command tab launchers.

---

## The 11 Strict-Syntax Skills

Every skill validates its arguments before reading files or running shell commands. Invalid or missing arguments fail fast with `[ERROR]` and `Usage:`.

| Skill | Strict Syntax | Tab & Tier | Purpose |
| :--- | :--- | :--- | :--- |
| `/init-project` | `/init-project [refresh]` | Tab 1 (High) | 4-question stack bootstrapper + zero-token analyzer installer (`AGENTS.md`, `GEMINI.md`, `CODEBASE_MAP.md`, `.jscpd.json`). |
| `/spec` | `/spec <new \| update> <topic>` | Tab 1 (High) | 5-question scoping interview -> lean `SPEC.md` + phased `TASKS.md`. |
| `/architect` | `/architect <plan \| review \| pack> [context]` | Tab 1 (High) | Read-only orchestrator. Reviews receipts/diffs, agrees TDD seams, packs `.agent/NEXT_TASK.md`. |
| `/state` | `/state <save \| resume>` | Tab 1 *(only)* | Architect-only session checkpoint (`.agent/STATE.md`) with git drift check. Zero Git writes. |
| `/build` | `/build [go]` | Tab 2 (Med/Low) | Stateless allowlist executor. Stops on 2 strikes or `pause`. Writes `.agent/LAST_RESULT.md`. |
| `/tdd` | `/tdd [target]` *(auto)* | Tab 2 (Med/Low) | Vertical-slice red -> green TDD at locked public seams with boundary fakes only. |
| `/debug` | `/debug <last \| <symptom>>` | Fresh Tab (High) | Repro-first root-cause loop (`last` pulls Builder's `BLOCKED` error from `LAST_RESULT.md`). |
| `/review` | `/review <git-ref> [--inline]` | Tab 1 *(fresh)* | Blind 2-axis diff review: Standards (`AGENTS.md` + `MY_STYLE.md`) before reading Spec. |
| `/audit` | `/audit [dupes \| lint \| style]` | Tab 1 (High) | Zero-token pre-scan (`jscpd` + native linters) -> tiered `.agent/AUDIT_REPORT.md`. |
| `/security` | `/security [secrets \| deps]` | Tab 1 (High) | Zero-token secret/config triage + boundary inspection -> `.agent/SECURITY_AUDIT.md`. |
| `/ship` | `/ship [check \| release]` | Tab 2 (Med/Low) | Secret guard, smart verify (reuses fresh `PASS` receipt), Conventional Commit, push, release check. |

See `docs/WORKFLOW.md` for the daily 7-step loop and escape hatches.

---

## License

MIT
