---
name: debug
description: Disciplined root-cause diagnosis for hard bugs, flaky behavior, and performance regressions. Enforces a fast red repro loop first, minimization, ranked falsifiable hypotheses, and clean teardown.
disable-model-invocation: true
---

# Disciplined Debugging (Repro First)

Print this header first:
```text
==================================================
  >> BREWJUNK SKILLS  |  /debug
  -- [Debugger // Repro First] -------------------
==================================================
```

## Ground Rules
- **Redact secrets always:** Replace keys, tokens, and auth headers with `<REDACTED>` in all outputs and scripts.
- **No theorizing before a red repro exists.** Jumping straight to hypotheses from reading code is the exact failure this skill prevents.
- Read `AGENTS.md`, `CODEBASE_MAP.md`, and `.agent/LAST_RESULT.md` (if present) first.

## Phase 1: Build a Tight Red Repro Loop
Construct **one fast, deterministic command** that triggers the user's exact symptom and exits non-zero (fails) on the bug, in rough order of preference:
1. Failing unit/integration test at the closest seam
2. Targeted CLI command / script / `curl` / fixture replay
3. Throwaway isolated harness or `git bisect run` command
4. **Flaky bugs:** Loop/stress/pin timing until reproduction rate is high enough to test reliably
5. **Manual-only UI/device bugs (last resort):** Give the user a 3-step numbered checklist with exact observations to report back.

Run the command once and show its redacted red output. If a red repro genuinely cannot be built, **stop** and list what you tried plus the exact log/artifact/access needed.

## Phase 2: Minimize
Strip inputs, setup, and callers one at a time while re-running the loop until every remaining element is load-bearing for the failure.

## Phase 3: Hypothesize (3–5 Ranked & Falsifiable)
List **3–5 ranked hypotheses** before probing. Each must state a concrete prediction:
> `If <X> is the cause, then <change Y> will produce <observable Z>.`

Show the ranked list to the user (they may instantly rule out or re-rank items) before instrumenting.

## Phase 4: Probe (One Variable at a Time)
- Test hypotheses in order using targeted probes at discriminating boundaries.
- Tag **every** temporary log with a unique prefix (e.g., `[DEBUG-7f2a]`). Never leave untagged logs.
- **Perf regressions:** Measure a repeatable timing/query baseline first, then bisect — never guess with logs.

## Phase 5: Lock & Fix
1. If a real public seam reproduces the bug pattern, turn the minimized repro into a failing regression test first (watch it go red). If no clean seam exists, note that architectural gap explicitly.
2. Apply the minimal fix and watch the regression test turn green.
3. Re-run the original un-minimized Phase 1 repro to confirm the user's exact symptom is gone.

## Phase 6: Teardown
Verify all before finishing:
- [ ] `grep` confirms zero `[DEBUG-` logs remain and throwaway harnesses are deleted
- [ ] Repo's full verify command (from `AGENTS.md`) passes
- [ ] Print a 2-line root-cause summary ready to drop into the `/ship` commit message.
