---
name: new-use-case
description: Scaffold one use case (a Command or a Query) as a vertical slice following the architecture rules - request, handler, response, validator, ports and tests.
when_to_use: When the user asks to add a new operation, endpoint, command or query to a service that follows the use-case/CQRS layout.
argument-hint: "<command|query> <Area> <Operation> [short description]"
---

# New use case

Arguments: `$ARGUMENTS` (kind, area, operation name, optional description). If any is missing or ambiguous, ask before writing files.

0. The use case should belong to an approved plan (`/plan`). If there is none, propose a short one first.
1. Read the project's CLAUDE.md and look at one or two existing use cases to copy the local conventions (folders, naming, result type, DI registration, test style). Existing conventions win over these defaults.
2. Decide and state in one line whether it is a **Command** (changes state, returns at most an id/ack) or a **Query** (no side effects). If it seems to be both, propose a split.
3. List the domain rules involved and where each one lives (entity/value object/domain service vs handler). Ask about any rule you would have to guess.
4. Write the tests first, next to the existing tests: happy path, each validation failure, each business-rule failure (asserting the error code), and edge cases.
5. Create the slice in `Features/<Area>/<Operation>/`:
   - request type (`<Operation>Command` / `<Operation>Query`) and response type,
   - validator for the request shape,
   - `<Operation>Handler` with the single entry point (`HandleAsync` / `execute`), depending only on ports,
   - new ports (interfaces) in the application layer and, if needed, their adapters in infrastructure,
   - the endpoint (one per use case) mapping the result to HTTP / Problem Details,
   - DI registration.
6. Run the build, the tests, lint/format and the architecture tests. Report what was verified and what was not, then suggest `/review` and `/qa` for the slice.

Do not call other handlers from the new handler, do not add a mediator library, and do not add flags outside the request type.
