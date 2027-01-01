# My Coding Style (Global Defaults)

- **Flat over clever:** Prefer early returns and plain functions over deep nesting, single-use wrappers, or speculative interfaces.
- **One source of truth:** Never duplicate helpers (formatters, validators, mappers, UI chrome); extract once used in 2+ places.
- **No Comments:** I need the code to speak for itself with clear variables and easy to follow logic. I don't want the codebase littered with comments.
- **Indentation and Formatting:** Properly align and space code so it's easy to read and follow. I like John Cormack's style of using a lot of white space.
- **Small, scannable files:** Flag files over ~350 lines or functions over ~50 lines when they mix unrelated concerns.
- **Zero dead weight:** Delete unused code, commented-out blocks, and leftover scaffolding—Git is the backup.
- **Pure core:** Keep business logic pure and framework-free so it stays fast to test and easy to read.
- **Clean Code:** I like the clean code approach by Uncle Bob Martin.
- **Functionality/Efficiency:** The program must be efficient, not abstracted away to oblivion. If there is a faster language and safer language to write something in, make a suggestion and we can discuss refactoring into another language.
