---
name: init-project
description: Interactive project bootstrapper for any common language. Auto-detects stack, runs a 4-question check-in, optionally installs zero-token local analyzers, and generates lean AGENTS.md, GEMINI.md, CODEBASE_MAP.md, JOB-SHEET.md, and .jscpd.json.
argument-hint: "[refresh]"
disable-model-invocation: true
---

# Project Bootstrapper

## Step 0: Strict Argument Gate (Validate First — Before Any Tool Calls)
Allowed grammar: `/init-project` (empty) OR `/init-project refresh` (exact single token).
- If any other argument is supplied, print ONLY the banner + error below and **stop immediately**:
```text
==================================================
  >> BREWJUNK SKILLS  |  /init-project
  -- [Architect // Bootstrap] --------------------
==================================================
[ERROR] Invalid argument.
Usage: /init-project [refresh]
  (empty) -- full 4-question bootstrap & analyzer install
  refresh -- re-detect tools & update AGENTS.md / CODEBASE_MAP.md only
```

Print this header first when valid:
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
1. Inspect root files for stack, package manager, and test/build commands (`build.gradle*`, `package.json`, `pyproject.toml`, `requirements.txt`, `Cargo.toml`, `go.mod`, `*.csproj`, etc.). **If the folder is empty (no manifests or source files found), do NOT guess the project type or stack.**
2. Check if `.agent/` is globally ignored (`git check-ignore -q .agent/NEXT_TASK.md`).
3. Check which local analyzers are available on `PATH` or in the project: `jscpd`, `biome`, `knip`, `ruff`, `vulture`, `lintDebug`, `detekt`, `staticcheck`, `cargo clippy`, `dotnet`.

## Step 2: Check-In
- **If `refresh`:** Skip tool installation; show proposed updates to `AGENTS.md` and `CODEBASE_MAP.md` and ask `ok` to write.
- **If empty folder (greenfield — no manifests detected):** Note that `/init-project` sets up shared agent guides and optional local checkers (not app source scaffolding), and ask these follow-up questions instead of guessing:
  1. **What are you building?** (e.g., website/web app, Android/iOS app, backend API, CLI, library)
  2. **Target stack & tools:** Preferred language, framework, and package manager — or if undecided yet, offer to run `/spike <topic>` and `/spec brainstorm <topic>` first (and run `/init-project refresh` once scaffolded).
  3. **Test, build & analyzers:** Preferred test/verify commands, TDD preference, and whether to install recommended zero-token analyzers (`jscpd` + stack-native linter).
  4. **Starter files:** Confirm writing `AGENTS.md`, `GEMINI.md`, `CODEBASE_MAP.md`, `JOB-SHEET.md` (if absent), `.jscpd.json`, and global gitignore for `.agent/` (if missing).
- **If existing project detected:** Present a compact **4-question summary** with detected defaults so the user can reply `ok` or override numbers:
  1. **Stack & Guardrails:** Language/framework, pinned versions, and architectural boundaries.
  2. **Test & Build Commands:** Quiet targeted single-test command + full verify command (and default TDD policy).
  3. **Zero-Token Analyzers:** Installed vs. recommended missing tools (`jscpd` + stack-native linter). Ask `Install missing tools? [Y/n]`.
  4. **Files to Create/Update:** Confirm `AGENTS.md`, `GEMINI.md`, `CODEBASE_MAP.md`, `JOB-SHEET.md` (if absent), `.jscpd.json`, and global gitignore for `.agent/` (if missing).

Wait for confirmation before installing or writing anything.

## Step 3: Install Approved Tools & Generate Lean Files
- Install only approved tools and verify with `--version` (do not loop on failure).
- Write (if `GEMINI.md` or `AGENTS.md` already exists, preserve custom rules and show a diff before replacing either file):
  1. `GEMINI.md` (1 line): `Read and follow AGENTS.md.` (preserve custom rules if already present).
  2. `AGENTS.md` (`< 55` lines): stack guardrails, boundaries, `Follow ~/.gemini/MY_STYLE.md`, exact **Targeted test / Full verify / Zero-token static audit** commands, and `.agent/` relay contract (preserve custom rules if already present).
  3. `CODEBASE_MAP.md` (`< 120` lines): compact tree + public entry points/signatures only.
  4. `JOB-SHEET.md` (only if absent) and `.jscpd.json` (`minLines: 8`, `minTokens: 50`, `reporters: ["ai"]`, stack ignores).
- Print a 5-line receipt and end with: `Next: run /spec brainstorm <topic> (in [think] mode) or /create-jobs (in [write] mode).`
