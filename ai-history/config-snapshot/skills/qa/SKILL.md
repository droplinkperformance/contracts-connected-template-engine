---
name: qa
description: Plan and run feature QA scoped to the plan's acceptance criteria, deciding PASS / FAIL / BLOCKED only from executed commands, and save the evidence in docs/qa.
when_to_use: After review, before delivery, or when the user asks to test or validate a feature end to end.
argument-hint: "[plan file]"
---

# QA

Input: `$ARGUMENTS` or the most recent approved plan in `docs/plans/`.

1. **Plan the scenarios** only for what the change touches. For each acceptance criterion list scenarios of type `happy`, `edge`, `error` and `regression`, each with: id, preconditions and data, exact command or request, expected observable result. Mark anything out of scope explicitly. Show the table and wait for ok if it includes slow or stateful steps (starting services, seeding data).
2. **Prepare** data idempotently (re-running the setup must not duplicate or corrupt state). Never use production endpoints or real credentials.
3. **Execute** each scenario with real commands (test runner, HTTP requests against the local service, CLI). Capture the exact command and the relevant output.
4. **Decide the result from the output only**:
   - `PASS`: the expected result is visible in the output.
   - `FAIL`: the output contradicts the expectation.
   - `BLOCKED`: the scenario could not be executed or the output is inconclusive. Unknown is never PASS.
   A generic test suite passing is not evidence for a scenario unless it contains a test that asserts that scenario.
5. **Report** to `docs/qa/<plan-slug>-<YYYYMMDD-HHMM>.md`:

| ID | AC | Type | Command | Expected | Observed (excerpt) | Result |
|---|---|---|---|---|---|---|

   End with: totals per result, the verdict (`PASS` only if every in-scope scenario passed; otherwise `FAIL` or `BLOCKED`), defects found (with `path:line` when known) and what was not covered.
6. Do not fix code inside this skill. Offer the fixes as a follow-up within the plan's scope.
