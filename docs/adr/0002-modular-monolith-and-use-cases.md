# 0002 Modular monolith by business context, one handler per use case

**Status**: Accepted (2026-12-10, decided by the user in the phase 2 review)

## Context

- The blocking rules must hold on the server whatever the screen shows (BR-40, BR-42, discovery
  "Constraints for later phases"), and validation must be testable on its own.
- P1 items attach in known places: more sources of candidates (N1, N5, N7), more checks (N4), states after
  Ready (N2), more than one standard and snapshot (N9, N10), another output of the summary (N3).
- Nothing may be added for P2 items. The time box is six hours in total.

## Options considered

1. **Modular monolith by business context, commands and queries separated, one handler per use case.**
   Pros: each rule has one place; server-side enforcement is structural; handlers are testable with fakes;
   P1 items add modules or handlers instead of editing existing ones. Cons: more files than a script.
2. **Transaction scripts in the routes.** Pros: fastest to type. Cons: rules end up in HTTP handlers, hard
   to test alone, and the live change on the call would touch routes.
3. **Separate packages per layer or per context.** Pros: boundaries enforced by the package manager.
   Cons: build wiring that a prototype does not repay.

## Decision

Option 1.

- Contexts: `standards` (bring in files, detect, classify, approve), `contracts` (fill, check, generate,
  Ready, download), `documents` (reading, writing and verifying Word packages, used by both), and `delivery`
  (created with N2, see ADR 0005).
- Inside a context: `domain`, `application/<use-case>`, `infrastructure`, `http`.
- Each use case is a command or a query, never both, with explicit input and output DTOs and one entry
  point: `execute(request, { signal })`. Queries read the same store; there are no read models.
- Routes are thin: validate the request shape once with Zod, call the handler, map the result.
- One explicit composition root wires adapters to handlers.
- Interfaces only at real boundaries (storage, the Word package, time and identifiers, later email and an
  LLM). No mediator, no generic repository, no base classes.
- Expected failures are `Result` values with stable error codes, mapped in one place to Problem Details
  (RFC 9457) with a correlation id. Exceptions are for unexpected failures only.
- Import boundaries are enforced by an ESLint rule that runs in `pnpm lint`, with no extra dependency.

## Consequences

- The dependency rule is checked by lint, not by a separate architecture test suite. Accepted for the time
  box; a dedicated test can replace it later without changing the code.
- `documents` is shared by two contexts, so its public surface must stay small and free of business rules
  about standards or contracts.
- Open: the exact list of use cases and the allowed imports between contexts are written in the phase 4
  plan. `docs/architecture/overview.md` gives the indicative list.
- Cross-use-case work is explicit (a handler never calls another handler).
