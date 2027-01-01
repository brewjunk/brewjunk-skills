# BrewJunk v1.1 Daily Workflow Cheat Sheet

## Two-Tab Setup & `Shift+Tab` Safety Switch

| Role | Launcher & Mode | Model Tier | Commands Run Here | Reset Rule |
| :--- | :--- | :--- | :--- | :--- |
| **Tab 1 — Architect** | `agy-arch in [think] mode` *(read-only)*<br>`agy-arch in [write] mode` *(Shift+Tab to save)* | **High** (`gemini-4-neon-high`) | **In `[think]` mode:** `/spec brainstorm`, `/spec update`, `/create-job`, `/inspect`<br>**In `[write]` mode:** `/spike`, `/spec write`, `/send-job`, `/state`, `/init-project`, `/audit`, `/security` | Keep alive 2–3 jobs; at ~140k tokens switch `agy-arch` to `[write]` mode, then run `/state save` -> `/clear` -> `/state resume`. |
| **Tab 2 — Builder** | `agy-build in [working] mode` | **Med / Low** (`gemini-helium-medium`) | `/build`, `/build go`, `/tdd` *(auto)*, `/finish-job` | **Always `/clear` after every job** (`PASS` -> `/inspect` or `/finish-job` -> `/clear`; `BLOCKED`/`PAUSED` -> `/clear`). |
| **Rescue Tab** | `agy` *(fresh tab)* | **High** | `/debug last` or `/debug <symptom>` | Open fresh on hard bugs or Builder 2-strike walls; `/clear` once fixed. |

> **Why `Shift+Tab`?** Treat `Shift+Tab` in `agy-arch` like a physical safety switch: `[think]` mode guarantees zero accidental file writes while thinking and inspecting; switching to `[write]` mode lets Architect save `.agent/RESEARCH.md`, `SPEC.md`, `TASKS.md`, `.agent/NEXT_TASK.md`, or `.agent/STATE.md` cleanly without generating extra plan files. Because `agy-arch` sets `BREWJUNK_ROLE=ARCHITECT`, your statusline badge stays locked to `< ARCHITECT >` while the mode bracket updates live. Plain `agy` remains completely untouched (vanilla CLI with no BrewJunk badge or mode gate), while `agy-arch` and `agy-build` opt into the locked roles.
>
> **Mode mapping:** Architect maps `plan` -> `[think]` and `default`/`accept-edits`/`auto` -> `[write]`; Builder maps `accept-edits`/`auto` -> `[working]` (so you never need to press `Shift+Tab` in `agy-build`).
>
> **Per-tab default models:** `agy-arch` launches with `gemini-4-neon-high` (Gemini Neon High) and `agy-build` launches with `gemini-helium-medium` (Gemini Helium Medium). Pass `--model` (or `-m`) to either launcher anytime to override on the fly.

## The `.agent/` Relay Folder (Globally Gitignored)

- `.agent/RESEARCH.md` (`< 60` lines): Optional pre-planning research brief from `/spike` (auto-read by `/spec` and `/create-job`).
- `.agent/NEXT_TASK.md` (`< 45` lines): Architect -> Builder work order + strict `Read ONLY` allowlist.
- `.agent/LAST_RESULT.md` (`<= 12` lines): Builder -> Architect status receipt (`PASS`, `BLOCKED`, `PAUSED`).
- `.agent/STATE.md` (`< 40` lines): Architect-only session checkpoint across `/clear`.
- `.agent/AUDIT_REPORT.md`: Tiered zero-token hygiene findings from `/audit`.
- `.agent/SECURITY_AUDIT.md`: Severity-ranked redacted findings from `/security`.

## Daily Workflow Loop

1. **Bootstrap once** *(run `agy-arch in [write] mode`)*:
   Run `/init-project`.
2. **Optional Research Spike** *(run `agy-arch in [write] mode`)*:
   Run `/spike <topic or question>` to verify live versions, API limits, and trade-offs into `.agent/RESEARCH.md`, then run `/clear` to flush search noise.
3. **Spec Workshop** *(start `agy-arch in [think] mode`)*:
   Run `/spec brainstorm <topic>` (or `/spec update <topic>` — auto-reads `.agent/RESEARCH.md` if present) and chat freely across turns. When ready, press `Shift+Tab` to switch `agy-arch in [write] mode`, run `/spec write`, then `/clear`.
4. **Create & Send Job**:
   - In `agy-arch in [think] mode`, run `/create-job` (or `/create-job <topic>`) to agree on scope, edge cases, and TDD seams (auto-reads `.agent/RESEARCH.md` if present).
   - Press `Shift+Tab` to switch `agy-arch in [write] mode`, then run `/send-job`.
5. **Build** *(run `agy-build in [working] mode`)*:
   Run `/build` (or `/build go`). Builder implements, verifies, writes `.agent/LAST_RESULT.md`, and suggests running `/inspect` in Architect (or `/finish-job` if you want to skip inspection).
6. **Pre-Commit Inspect** *(optional, in `agy-arch in [think] mode`)*:
   Run `/inspect` to inspect Builder's uncommitted changes and `.agent/LAST_RESULT.md` blind (Standards first, then Spec).
   - **If issues found:** Press `Shift+Tab` to switch `agy-arch in [write] mode`, run `/send-job`, run `/build go` in Builder, and re-run `/inspect`.
7. **Finish & Clear** *(in `agy-build in [working] mode`)*:
   Run `/finish-job` (reuses Builder's fresh `PASS` receipt if unchanged, commits with Conventional Commits, and pushes), then run `/clear` in Builder.
8. **Reset Architect (~140k tokens) & Milestone Gates**:
   - Switch `agy-arch in [write] mode`, then run `/state save` -> `/clear` -> `/state resume`.
   - Switch `agy-arch in [write] mode` for `/audit` and `/security` at milestone checkpoints (they write `.agent/AUDIT_REPORT.md` and `.agent/SECURITY_AUDIT.md`).

## Escape Hatches

- **Builder fails twice on the same error:** Stops and writes `Status: BLOCKED`. Run `/clear` in Builder, then open a fresh High tab and run `/debug last` (or run `/send-job` in `agy-arch in [write] mode` if the brief itself needed adjustment).
- **Need to stop mid-job in Builder:** Type `pause`. Builder writes `Status: PAUSED` + remaining steps -> run `/clear` in Builder -> run `/send-job` in `agy-arch in [write] mode` to resume cleanly.
