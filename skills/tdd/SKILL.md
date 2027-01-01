---
name: tdd
description: Test-driven development discipline using red -> green vertical slices at public seams with boundary fakes only. Invoked automatically by /build when ## TDD Seams is present, or explicitly via /tdd <target>.
argument-hint: "[target]"
disable-model-invocation: true
---

# Test-Driven Development (Red -> Green)

## Step 0: Strict Argument Gate
- **Auto-invoked from `/build`:** Proceed directly using `## TDD Seams` from `.agent/NEXT_TASK.md` (do not re-ask the user).
- **Standalone `/tdd`:** Requires a non-empty `<target>` if `.agent/NEXT_TASK.md` has no `## TDD Seams`. Otherwise print ONLY the banner + error below and **stop immediately**:
```text
==================================================
  >> BREWJUNK SKILLS  |  /tdd
  -- [Builder // Red-Green] ----------------------
==================================================
[ERROR] No ## TDD Seams in .agent/NEXT_TASK.md and no target provided.
Usage: /tdd <target>
  (auto)   -- invoked by /build when ## TDD Seams is present
  <target> -- class, module, or behavior to test-drive standalone
```

Print this header first when valid:
```text
==================================================
  >> BREWJUNK SKILLS  |  /tdd
  -- [Builder // Red-Green] ----------------------
==================================================
```

## 1. Lock Public Seams First
- **From `/build`:** Use the locked `## TDD Seams` directly.
- **Standalone:** Propose the public seam(s) with 1 line each on what they catch and miss, and confirm with the user before writing any test.
- Tests live strictly at **public seams**, never against private internals.

## 2. Vertical Slices Only (Strict Loop)
Work one thin behavior slice at a time — never write all tests up front:
1. **Red:** Write **one** failing test for the next concrete behavior. Run only that single test and confirm it fails for the expected reason.
2. **Green:** Write the smallest implementation needed to pass it. Re-run the single test until green.
3. **Repeat** for the next behavior slice.
4. **No refactoring inside the loop:** Defer structural refactoring to `/inspect`.

## 3. Non-Negotiable Test Rules
- **Independent expected values:** Assert against known-good literals or spec examples — never recompute expected values using the same formula as the implementation.
- **Mock system boundaries only:** Fake/stub only external I/O (network, clock/time, RNG, filesystem, external SDKs) via injected interfaces. Never mock internal collaborators or assert call counts/order.
- **No mock drift:** Match fake return shapes and errors to real dependency contracts or recorded fixtures.
- **Verify through the public interface:** Never inspect private state or bypass the API.
