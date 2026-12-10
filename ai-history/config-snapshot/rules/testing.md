---
paths:
  - "**/test/**"
  - "**/tests/**"
  - "**/*.Tests/**"
  - "**/*Tests.cs"
  - "**/*.spec.ts"
  - "**/*.test.ts"
  - "**/*.spec.js"
  - "**/*.test.js"
---

# Testing rules

- Test pyramid: domain and handler unit tests (fast, with in-memory fakes of ports), a few integration tests per adapter (real dependencies via Testcontainers or equivalent), API tests for the main flows, and architecture tests for the dependency rule.
- Every async test awaits the code under test. A test that can finish before its assertions run is a bug.
- Arrange / Act / Assert, one behaviour per test. Name: `Method_ShouldOutcome_WhenCondition` (.NET) or `it("should <outcome> when <condition>")` (TS).
- Cover positive, negative, edge and regression cases for every business rule. Assert error codes, not just "it threw".
- Prefer hand-written fakes of ports over mocking libraries; mock only at process boundaries.
- Tests are isolated: no shared mutable state between tests, no order dependence, deterministic time and ids (inject a clock and an id generator).
- Never weaken, skip or delete a test to make a build pass. If a test is wrong, say why and fix it explicitly.
