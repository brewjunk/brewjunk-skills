---
name: tdd
description: Test-driven development discipline using red -> green vertical slices at public seams with boundary fakes only. Invoked automatically by /build when ## TDD Seams is present, or explicitly via /tdd.
---

# Test-Driven Development (Red -> Green)

Print this header first:
```text
==================================================
  >> BREWJUNK SKILLS  |  /tdd
  -- [Builder // Red-Green] ----------------------
==================================================
```

## 1. Lock Public Seams First
- **From `/build`:** If `.agent/NEXT_TASK.md` already lists `## TDD Seams`, use those locked seams directly — do not re-ask the user.
- **Standalone `/tdd`:** Before writing any test, propose the public seam(s) with 1 line each on what they catch and miss, and confirm with the user.
- Tests live strictly at **public seams** (behavior callers care about), never against private internals.

## 2. Vertical Slices Only (Strict Loop)
Work one thin behavior slice at a time — never write all tests up front (horizontal slicing):
1. **Red:** Write **one** failing test for the next concrete behavior. Run only that single test and confirm it fails for the expected reason.
2. **Green:** Write the smallest implementation needed to make that test pass. Re-run the single test until green.
3. **Repeat** for the next behavior slice.
4. **No refactoring inside the loop:** Keep code clean as you go, but defer structural refactoring to `/review`.

## 3. Non-Negotiable Test Rules
- **Independent expected values:** Assert against known-good literals or spec examples — never recompute expected values using the same formula as the implementation (no tautological tests).
- **Mock system boundaries only:** Fake/stub only external I/O (network, clock/time, RNG, filesystem, external SDKs) via injected interfaces. Never mock internal collaborators or assert call counts/order.
- **No mock drift:** Match fake return shapes and errors to real dependency contracts or recorded fixtures.
- **Verify through the public interface:** Never inspect private state or bypass the API to assert side effects.
