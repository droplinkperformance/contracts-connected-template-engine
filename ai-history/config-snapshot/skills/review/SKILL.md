---
name: review
description: Review the current change against the plan, the architecture rules and correctness, producing findings with evidence, a severity, a verdict and an acceptance-criteria coverage matrix saved in docs/reviews.
when_to_use: After implementing a plan or a use case, before QA and before preparing a commit or PR, or when the user asks for a review.
argument-hint: "[base ref or paths] [plan file]"
---

# Review

Scope: `$ARGUMENTS`, defaulting to the diff of the working tree and the current branch against its merge-base with the main branch, plus untracked files. Use the most recent approved plan in `docs/plans/` unless another is given. Do not edit code during the review.

1. **Freshness**: report `git status`, the base used and whether the branch is behind or diverged. If the state is unclear, say so instead of reviewing silently.
2. **Previous reviews**: if `docs/reviews/<slug>-*.md` exists, classify each earlier finding as `fixed | partial | pending | answered | wont_fix`, with evidence. Never repeat a finding already reported unless it reappeared.
3. **Architecture**: delegate to the `architecture-reviewer` subagent with the same scope and merge its findings.
4. **Correctness and quality**: logic errors, edge cases, error handling, concurrency, security (input validation, authz, secrets, injection), performance (complexity, N+1, unnecessary I/O), tests that do not really assert. A fix that breaks something else is a new finding.
5. **Coverage matrix**: for each acceptance criterion, map criterion → code (`path:line`) → test (`path:line`) → status (covered / partial / missing).
6. Run the fast checks (build, tests, lint) and include the real result.

Findings format, ordered by severity:

| Severity | File:line | Finding | Why it matters | Suggested fix | Confidence |
|---|---|---|---|---|---|

Severity: `blocker` (wrong behaviour, data loss, security, broken build/tests), `major` (rule violation, missing test for a rule, maintainability risk), `minor` (clarity, naming, small improvements). Do not report what linters/formatters already enforce.

Verdict, with one-line reason:
- `approved`: no blocker/major findings, all ACs covered.
- `approved_with_reservations`: only minor findings or explicitly deferred items.
- `changes_requested`: any major finding or AC not covered.
- `rejected`: blocker findings or the change does not meet the plan.

Save the report to `docs/reviews/<plan-slug>-<YYYYMMDD-HHMM>.md` and print the verdict, the counts per severity and the path. Offer to fix in order blocker → major → minor, staying inside the plan's scope.
