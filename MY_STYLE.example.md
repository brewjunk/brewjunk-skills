# My Coding Style (Global Defaults)

- **Flat over clever:** Prefer early returns and plain functions over deep nesting, single-use wrappers, or speculative interfaces.
- **One source of truth:** Never duplicate helpers (formatters, validators, mappers, UI chrome); extract once used in 2+ places.
- **Small, scannable files:** Flag files over ~350 lines or functions over ~50 lines when they mix unrelated concerns.
- **Explicit names, minimal comments:** Rename unclear variables/functions instead of explaining them; comment only non-obvious *why*, never *what*.
- **Zero dead weight:** Delete unused code, commented-out blocks, and leftover scaffolding — Git is the backup.
- **Pure core:** Keep business logic pure and framework-free so it stays fast to test and easy to read.
