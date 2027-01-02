# Test-Driven Development (Red -> Green)

Loaded automatically by `/build` when `.agent/NEXT_TASK.md` contains `## TDD Seams`.

## 1. Lock Public Seams First

- Use the locked `## TDD Seams` from `.agent/NEXT_TASK.md` directly (do not re-ask the user).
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
