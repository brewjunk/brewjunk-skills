---
name: init-project
description: Interactive project bootstrapper for any common language. Auto-detects stack, runs a 4-question check-in, optionally installs zero-token local analyzers, and generates lean AGENTS.md, GEMINI.md, CODEBASE_MAP.md, TASKS.md, and .jscpd.json.
disable-model-invocation: true
---

# Project Bootstrapper

Print this header first:
```text
==================================================
  >> BREWJUNK SKILLS  |  /init-project
  -- [Architect // Bootstrap] --------------------
==================================================
```

## Strict Scope
- Inspect ONLY the repo root (build/manifest files, top-level folders, and `git config`) — never bulk-read source code.
- Always confirm before installing global or project-local CLI tools.
- Keep generated agent docs ultra-lean so every future turn stays token-efficient.

## Step 1: Detect Stack & Tools (Zero-Read Triage)
1. Inspect root files for stack, package manager, and test/build commands (`build.gradle*`, `package.json`, `pyproject.toml`, `requirements.txt`, `Cargo.toml`, `go.mod`, `*.csproj`, etc.).
2. Check if `.agent/` is globally ignored (`git check-ignore -q .agent/NEXT_TASK.md`).
3. Check which local analyzers are available on `PATH` or in the project:
   - Universal: `jscpd`
   - JS/TS: `biome`, `knip` | Python: `ruff`, `vulture`
   - Kotlin/Android: Gradle `lintDebug`, `detekt`
   - Go: `staticcheck` | Rust: `cargo clippy` | C#: `dotnet`

## Step 2: 4-Question Check-In (Pre-Filled Defaults)
Present detected defaults so the user can reply `ok` to accept all or override specific numbers:
1. **Stack & Guardrails:** Language/framework, pinned versions to preserve, and architectural boundaries (e.g., pure core vs. UI/framework layer).
2. **Test & Build Commands:** Quiet targeted single-test command + full verify command (and whether TDD is default-on for logic tasks).
3. **Zero-Token Analyzers:** Already installed vs. recommended missing tools (`jscpd` + stack-native linter/dead-code tool). Ask `Install missing tools? [Y/n]`.
4. **Files to Create/Update:** Confirm `AGENTS.md`, `GEMINI.md`, `CODEBASE_MAP.md`, `TASKS.md` (if absent), `.jscpd.json`, and global gitignore for `.agent/` (if missing).

Wait for user confirmation before installing or writing anything.

## Step 3: Install Approved Tools
- Install only tools approved in Q3 (prefer project dev-deps for JS/TS/Python; native user install like `irm https://jscpd.dev/install.ps1 | iex` for `jscpd` on Windows).
- Verify each installed tool with `--version`; if an installer fails, report cleanly and do not loop.
- If `.agent/` is not globally ignored and user approved, add `.agent/` to `~/.gitignore_global` and set `git config --global core.excludesfile`.

## Step 4: Generate Lean Agent Files
1. **`GEMINI.md` (1 line):** `Read and follow AGENTS.md.` (skip if `GEMINI.md` already has custom rules; instead ensure it references `AGENTS.md`).
2. **`AGENTS.md` (strictly < 55 lines):**
   - Stack & version guardrails (from Q1)
   - Architecture boundaries + `Follow ~/.gemini/MY_STYLE.md for personal coding style.`
   - Exact quiet commands: **Targeted test**, **Full verify**, and **Zero-token static audit** (using the tools verified in Step 3)
   - 2-line relay contract: `.agent/NEXT_TASK.md` (Architect -> Builder allowlist) and `.agent/LAST_RESULT.md` (Builder -> Architect <=12-line receipt).
3. **`CODEBASE_MAP.md` (strictly < 120 lines):** Compact file tree + public entry points/signatures only (no bodies or prose; minimal skeleton for empty repos).
4. **`TASKS.md`:** Clean milestone checklist skeleton (only if absent).
5. **`.jscpd.json`:** `minLines: 8`, `minTokens: 50`, `reporters: ["ai"]`, plus stack-appropriate ignore globs (`build/`, `dist/`, `node_modules/`, `.venv/`, `target/`, `bin/`, `obj/`, `.agent/`, `*.min.*`).

## Step 5: Wrap Up
Print a 5-line receipt (created files, installed tools) and end with:
`Next: run /spec (new app/feature) or /architect (start planning).`
