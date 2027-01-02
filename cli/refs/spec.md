# Feature & Project Scoping (Read-Only Workshop)

## Strict Scope

- **NEVER edit source code or run build/test commands.**
- During `brainstorm` and `update`, write **zero files** — stay purely conversational until `/spec write`.
- During `write`, write ONLY `SPEC.md`.
- Automatically read `.agent/RESEARCH.md` first if it exists (skip cleanly if it does not).
- In an existing repo (`update`), read `AGENTS.md`, `CODEBASE_MAP.md`, and existing `SPEC.md` first — never bulk-read source files.

## Mode Behavior

- **`brainstorm <topic>` (use in `[think]` mode):** Unhurried, multi-turn discovery workshop. Challenge assumptions, ask sharp questions, and explore goals, flows, edge cases, constraints, and non-goals across as many turns as the user wants. Write **no files** until the user switches via `Shift+Tab` to `[write]` and runs `/spec write`.
- **`update <topic>` (use in `[think]` mode):** Same multi-turn workshop for a new milestone in an existing repo. Read `AGENTS.md`, `CODEBASE_MAP.md`, and existing `SPEC.md` first, then refine the new milestone conversationally with zero files written until `Shift+Tab` -> `[write]` -> `/spec write`.
- **`write` (use in `[write]` mode):** Stop immediately if no `/spec brainstorm` or `/spec update` workshop occurred in this session. Otherwise distill the session into:
  - `SPEC.md`: Overview, Core Flows, Data/Architecture Boundaries, Edge Cases, Explicit Non-Goals, Verification Standard (when updating an existing `SPEC.md`, merge by section without dropping unaffected sections).
    End with 1 line: `Spec locked in SPEC.md -- run /create-jobs (stay in [write], or /clear first).`
