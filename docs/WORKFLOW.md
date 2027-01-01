# BrewJunk Daily Workflow Cheat Sheet

## Two-Tab Setup

| Role | Model Tier | Commands Run Here | Reset Rule |
| :--- | :--- | :--- | :--- |
| **Tab 1 — Architect** | **High** | `/init-project`, `/spec`, `/architect`, `/state`, `/review`, `/audit`, `/security` | Keep alive for 2–3 tasks; at ~140k tokens run `/state save` -> `/clear` -> `/state resume`. |
| **Tab 2 — Builder** | **Medium / Low** | `/build` (or `/build go`), `tdd` *(auto)*, `/ship` | **Always `/clear` after every task** (`PASS` -> test -> `/ship` -> `/clear`; `BLOCKED`/`PAUSED` -> `/clear`). |
| **Escalation Tab** | **High** | `/debug` | Open fresh on hard bugs or Builder 2-strike walls; `/clear` once fixed. |

## The `.agent/` Relay Folder (Globally Gitignored)

- `.agent/NEXT_TASK.md` (`< 45` lines): Architect -> Builder execution brief + strict `Read ONLY` allowlist.
- `.agent/LAST_RESULT.md` (`<= 12` lines): Builder -> Architect status receipt (`PASS`, `BLOCKED`, `PAUSED`).
- `.agent/STATE.md` (`< 40` lines): Architect-only session checkpoint across `/clear`.
- `.agent/AUDIT_REPORT.md`: Tiered zero-token hygiene findings from `/audit`.
- `.agent/SECURITY_AUDIT.md`: Severity-ranked findings from `/security`.

## Escape Hatches

- **Architect context full (~140k tokens):** `/state save` -> `/clear` -> `/state resume`.
- **Builder fails twice on the same error:** Builder stops and writes `Status: BLOCKED` to `.agent/LAST_RESULT.md`. Run `/clear` in Builder, then ask Architect to inspect `.agent/LAST_RESULT.md` (or open a fresh High tab and run `/debug`).
- **Need to stop mid-task in Builder:** Type `pause`. Builder writes `Status: PAUSED` + remaining steps to `.agent/LAST_RESULT.md` -> `/clear` Builder -> Architect packs the remainder.
- **Unbiased code review:** Run `/clear` in Tab 1 first, then `/review <commit-or-tag>`.
