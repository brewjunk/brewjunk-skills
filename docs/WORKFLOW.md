# BrewJunk Daily Workflow Cheat Sheet

## Two-Tab Setup

| Role | Launcher / Badge | Model Tier | Commands Run Here | Reset Rule |
| :--- | :--- | :--- | :--- | :--- |
| **Tab 1 — Architect** | `agy-arch` / `< ARCHITECT >` | **High** | `/init-project`, `/spec`, `/architect`, `/state`, `/review`, `/audit`, `/security` | Keep alive 2–3 tasks; at ~140k tokens run `/state save` -> `/clear` -> `/state resume`. |
| **Tab 2 — Builder** | `agy-build` / `< BUILDER >` | **Med / Low** | `/build` (or `/build go`), `/tdd` *(auto)*, `/ship` | **Always `/clear` after every task** (`PASS` -> test -> `/ship` -> `/clear`; `BLOCKED`/`PAUSED` -> `/clear`). |
| **Escalation Tab** | `agy` | **High** | `/debug last` (or `/debug <symptom>`) | Open fresh on hard bugs or Builder 2-strike walls; `/clear` once fixed. |

## The `.agent/` Relay Folder (Globally Gitignored)

- `.agent/NEXT_TASK.md` (`< 45` lines): Architect -> Builder execution brief + strict `Read ONLY` allowlist.
- `.agent/LAST_RESULT.md` (`<= 12` lines): Builder -> Architect status receipt (`PASS`, `BLOCKED`, `PAUSED`).
- `.agent/STATE.md` (`< 40` lines): Architect-only session checkpoint across `/clear`.
- `.agent/AUDIT_REPORT.md`: Tiered zero-token hygiene findings from `/audit`.
- `.agent/SECURITY_AUDIT.md`: Severity-ranked redacted findings from `/security`.

## Daily 7-Step Loop

1. **New repo once (Tab 1):** `/init-project` (and `/spec new <topic>` if greenfield).
2. **Plan (Tab 1):** `/architect plan <topic>` -> agree TDD seams -> `/architect pack`.
3. **Execute (Tab 2):** `/build` (or `/build go`) -> writes `.agent/LAST_RESULT.md`.
4. **Verify & Ship (Tab 2):** Test manually -> `/ship` -> `/clear` Builder.
5. **Next slice (Tab 1):** `/architect review` -> discuss next slice -> `/architect pack`.
6. **Reset Tab 1 (~140k tokens):** `/state save` -> `/clear` -> `/state resume`.
7. **Milestone gates (Tab 1, fresh `/clear`):** `/review <ref>`, `/audit`, and `/security`.

## Escape Hatches

- **Builder fails twice on the same error:** Stops and writes `Status: BLOCKED`. `/clear` Builder -> open fresh High tab -> `/debug last`.
- **Need to stop mid-task in Builder:** Type `pause`. Writes `Status: PAUSED` + remaining steps -> `/clear` Builder -> `/architect review`.
- **Unbiased code review:** Run `/clear` in Tab 1 first, then `/review <commit-or-tag>` (or pass `--inline` to bypass intentionally).
