# brewjunk-skills

A lean, token-disciplined **Dual-CLI Software Engineering Workflow** for **Gemini CLI**.

Most AI coding setups dump huge prompt libraries into context and let one overloaded agent wander across 30 files. `brewjunk-skills` splits the job into two focused terminals connected by tiny scratch files inside a globally ignored `.agent/` folder:

- **Tab 1 — Architect (`High` model, Read-Only):** Plans architecture, scopes specs, reviews diffs, runs zero-token audits, owns session resets, and writes tight `< 45`-line execution briefs to `.agent/NEXT_TASK.md`.
- **Tab 2 — Builder (`Medium`/`Low` model, Stateless):** Reads **only** the allowlisted files in `.agent/NEXT_TASK.md`, implements (using vertical-slice TDD when requested), verifies, writes a `<= 12`-line receipt to `.agent/LAST_RESULT.md`, ships via Git, and `/clear`s every task.

Built and battle-tested shipping real software — cutting typical multi-file task context from 80k+ tokens down to ~25k–45k tokens with zero copy-pasting between tabs.

---

## Quick Start (60 Seconds)

**Windows (PowerShell):**
```powershell
git clone https://github.com/<your-username>/brewjunk-skills.git
cd brewjunk-skills
.\install.ps1            # Links skills via zero-admin Junctions + sets MY_STYLE.md & global gitignore
# Optional: .\install.ps1 -CleanLegacy
```

**macOS / Linux:**
```bash
git clone https://github.com/<your-username>/brewjunk-skills.git
cd brewjunk-skills
chmod +x install.sh && ./install.sh
```

Then edit `~/.gemini/MY_STYLE.md` to lock in your personal coding taste across every repo.

---

## The 11 Skills

| Skill | Tab | Model Tier | Purpose |
| :--- | :--- | :--- | :--- |
| `/init-project` | Tab 1 | High | 4-question bootstrapper: detects stack, installs zero-token scanners (`jscpd` + native linters), writes `AGENTS.md`, `GEMINI.md`, `CODEBASE_MAP.md`, `.jscpd.json`. |
| `/spec` | Tab 1 | High | 5-question interview for a new app or big milestone -> lean `SPEC.md` + phased `TASKS.md`. |
| `/architect` | Tab 1 | High | Read-only planner & reviewer. Agrees TDD seams and packs `.agent/NEXT_TASK.md` (`< 45` lines). |
| `/state` | Tab 1 *(only)* | High | `/state save` writes `.agent/STATE.md` before `/clear`; `/state resume` reloads with a git drift check. |
| `/build` | Tab 2 | Med / Low | Stateless allowlist executor (`/build go` skips confirmation). Stops on 2 strikes or `pause`. |
| `tdd` *(auto)* | Tab 2 | Med / Low | Vertical-slice red -> green TDD at locked public seams with boundary fakes only. |
| `/debug` | Fresh Tab | High | Repro-first root-cause loop: fast red command -> minimize -> ranked falsifiable hypotheses -> cleanup. |
| `/review` | Tab 1 *(fresh)* | High | Blind 2-axis diff review: Standards (`AGENTS.md` + `MY_STYLE.md`) before reading the Spec. |
| `/audit` | Tab 1 | High | Zero-token pre-scan (`jscpd` + native linters) -> tiered `.agent/AUDIT_REPORT.md` (dead code, dupes, bloat). |
| `/security` | Tab 1 | High | Zero-token secret/config triage + boundary inspection -> `.agent/SECURITY_AUDIT.md` (Critical–Low). |
| `/ship` | Tab 2 | Med / Low | Secret guard, smart verify (reuses fresh `PASS` receipt), Conventional Commit, push, optional release check. |

---

## Daily Loop

1. **New repo once (Tab 1):** `/init-project` (then `/spec` if greenfield).
2. **Plan (Tab 1 — High):** `/architect` -> discuss -> `"lock it in"` -> writes `.agent/NEXT_TASK.md`.
3. **Execute (Tab 2 — Med/Low):** `/build` (or `/build go`) -> writes `.agent/LAST_RESULT.md`.
4. **Verify & Ship (Tab 2):** Test manually -> `/ship` -> `/clear`.
5. **Next slice (Tab 1):** `"Check LAST_RESULT and git diff HEAD~1 — what's next?"`
6. **Reset Tab 1 (~140k tokens):** `/state save` -> `/clear` -> `/state resume`.
7. **Milestone gates (Tab 1, fresh `/clear`):** `/review <tag-or-sha>`, `/audit`, and `/security`.

See `docs/WORKFLOW.md` for the full cheat sheet and escape hatches.

---

## License

MIT
