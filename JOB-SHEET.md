# JOB-SHEET.md — brewjunk-skills

Next Job #: 27

- [ ] 26. Add zero-token per-turn elapsed timer to BrewJunk status line — Start timer in `cli/mode-gate.js` (`PreInvocation`, `invocationNum === 0`, allowed slash & plain-text prompts, non-subagent, valid `BREWJUNK_ROLE` + `BREWJUNK_TAB_ID`) writing `<tmpdir>/brewjunk-timer-<tabId>.json` atomically; stop and record `lastMs` in new zero-dep `cli/turn-timer.js` (`Stop` hook returning `{"decision":"stop"}`, ignoring vanilla/subagents); render compact dim suffix (`| 1m 05s...` while running, `| last: 4m 18s` when stopped) in `cli/statusline.js` (vanilla stays 0-byte/no files); wire `brewjunk-turn-timer.Stop` in `install.ps1`/`install.sh`, add exit cleanup + 24h stale sweep in `cli/profile-helpers.ps1`/`cli/profile-helpers.sh`, and add Group 2/3/4 checks in `scripts/verify.js` (Suggested Model: Medium).
