---
name: plan
description: Turn a task or requirement into an approved implementation plan saved in docs/plans, with closed scope, invariants, acceptance criteria and definition of done.
when_to_use: Before implementing any non-trivial change, or when the user asks for a plan, a spec or an investigation of how to build something.
argument-hint: "<task or requirement>"
---

# Plan

Input: `$ARGUMENTS` (task, requirement or brief excerpt). Investigate read-only first; do not change code.

1. Read the relevant parts of the brief, the project CLAUDE.md and the code. Collect evidence (`path:line`) for the current behaviour.
2. List open questions. Ask the ones that change the design before writing the plan; record the rest as assumptions.
3. Write the plan to `docs/plans/NNNN-<kebab-slug>.md` (next free number, start at `0001`), in English, using this template. Keep it under ~120 lines; drop sections that do not apply.

```markdown
# NNNN — <title>
Status: Draft | Approved | Done | Superseded by NNNN

## Mission
One paragraph: the outcome and why it matters.

## Context and evidence
Current behaviour with `path:line` references; constraints from the brief.

## Scope
- Changes: ...
- Does not change: ...
## Out of scope
- Item — reason.

## Invariants (must not regress)
## Design decisions
Decision — alternatives considered — reason. Link ADRs when they exist.

## Acceptance criteria
- [ ] AC1: observable, testable statement.

## Implementation order
1. Small, verifiable steps (tests first for business rules).

## Tests
Per acceptance criterion: unit / integration / API test that proves it.

## Risks and assumptions
Each with confidence: verified / observed / user-confirmed / inferred.

## Definition of done
Exact commands that must pass (build, tests, lint, format, typecheck) plus review and QA verdicts.

## Delivery
Checklist of ACs, files changed, deferred items with reasons.
```

4. Show a short summary (mission, scope, ACs, risks) and **stop for explicit approval**. On approval set `Status: Approved`.
5. While implementing, keep the plan current: tick ACs, record changed decisions (and add an ADR with `/adr` for significant ones).
