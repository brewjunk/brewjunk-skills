---
name: debug
description: Disciplined root-cause diagnosis for hard bugs, flaky behavior, and performance regressions. Enforces a fast red repro loop first, minimization, ranked falsifiable hypotheses, and clean teardown.
argument-hint: "<last | <symptom>>"
disable-model-invocation: true
---

# Disciplined Debugging (Repro First)

## Step 0: Strict Argument Gate (Validate First — Before Any Tool Calls)
Allowed grammar: `/debug last` OR `/debug <symptom>` (non-empty argument required).
- If empty, print ONLY the banner + error below and **stop immediately**:
```text
==================================================
  >> BREWJUNK SKILLS  |  /debug
  -- [Debugger // Repro First] -------------------
==================================================
[ERROR] Missing debug target.
Usage: /debug <last | <symptom>>
  last      -- pull the BLOCKED error straight from .agent/LAST_RESULT.md
  <symptom> -- describe the failing behavior, crash, or regression
```

Print this header first when valid:
```text
==================================================
  >> BREWJUNK SKILLS  |  /debug
  -- [Debugger // Repro First] -------------------
==================================================
```

## Ground Rules
- **Redact secrets always:** Replace keys, tokens, and auth headers with `<REDACTED>` in all outputs and scripts.
- **No theorizing before a red repro exists.**
- Read `AGENTS.md`, `CODEBASE_MAP.md`, and `.agent/LAST_RESULT.md` (mandatory when invoked as `/debug last`) first.

## Phase 1: Build a Tight Red Repro Loop
Construct **one fast, deterministic command** that triggers the exact symptom and fails (non-zero exit), in order of preference:
1. Failing unit/integration test at the closest seam
2. Targeted CLI command / script / `curl` / fixture replay
3. Throwaway isolated harness or `git bisect run`
4. **Flaky bugs:** Loop/stress/pin timing until reproduction rate is high enough to test reliably
5. **Manual-only UI/device bugs (last resort):** Give a 3-step numbered checklist with exact observations to report back.

Run it once and show redacted red output. If impossible, **stop** and state what you tried plus the exact artifact/log needed.

## Phase 2: Minimize
Strip inputs, setup, and callers one at a time while re-running the loop until every remaining element is load-bearing.

## Phase 3: Hypothesize (3–5 Ranked & Falsifiable)
List **3–5 ranked hypotheses** before probing. Each must state a falsifiable prediction:
> `If <X> is the cause, then <change Y> will produce <observable Z>.`

Show the ranked list to the user before instrumenting.

## Phase 4: Probe (One Variable at a Time)
- Probe hypotheses in order at discriminating boundaries.
- Tag **every** temporary log with a unique prefix (e.g., `[DEBUG-7f2a]`). Never leave untagged logs.
- **Perf regressions:** Measure a repeatable baseline first, then bisect.

## Phase 5: Lock & Fix
1. Turn the minimized repro into a failing regression test at a real public seam first (or note the architectural seam gap explicitly).
2. Apply the minimal fix and watch the regression test go green.
3. Re-run the original un-minimized Phase 1 repro to confirm the exact symptom is gone.

## Phase 6: Teardown
- [ ] `grep` confirms zero `[DEBUG-` logs remain and throwaway harnesses are deleted
- [ ] Repo's full verify command (from `AGENTS.md`) passes
- [ ] Overwrite `.agent/LAST_RESULT.md` (`<= 12` lines) with `Status: PASS`, `Job:` (if `.agent/NEXT_TASK.md` is active), `Base Commit:` (`git rev-parse --short HEAD`), and `Worktree Hash:` (from `node "$HOME/.gemini/antigravity-cli/brewjunk/worktree-hash.js"`)
- [ ] Print a 2-line root-cause summary ready for `/finish-job`.
