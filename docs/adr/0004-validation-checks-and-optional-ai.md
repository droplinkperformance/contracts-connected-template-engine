# 0004 Validation checks as an ordered list; AI optional and absent from P0

**Status**: Accepted (2026-12-10, decided by the user after the spike)

## Context

- Findings have three severities (BR-35): ERROR blocks, WARNING needs acknowledgement, INFO informs.
- P0 checks: BR-36a to 36f, BR-37a, BR-37b. Acknowledgements are stored and invalidated when a related
  value changes (BR-39). N4 adds checks later.
- Blocking checks must be enforced on the server, deterministic, extensible and testable on their own
  (discovery, "Constraints for later phases").
- The whole flow must work with no LLM key (BR-03, AC-M11). AI may only propose (BR-04). Candidates and
  proposals come from comparison in P0 and from rules and AI later (N1, N5, N7).

## Options considered

Checks:

1. **An ordered list of check objects, each a pure function returning findings.** Pros: one check per rule,
   testable alone, order explicit, N4 adds entries. Cons: a little structure up front.
2. **Rules expressed in a schema library.** Pros: no new concept. Cons: cross-field and file-level rules
   (leftovers, integrity) do not fit; severities and acknowledgements need a second mechanism anyway.
3. **A hard-coded sequence in the handler.** Pros: shortest. Cons: not extensible, tests go through the handler.

AI:

1. **No LLM code in P0; candidates and proposals carry their origin.** Pros: no key needed, nothing to
   fake, later sources plug into the same confirmation step. Cons: the prototype shows no AI feature unless
   N7 is reached.
2. **An AI feature behind a flag in P0.** Pros: something to show. Cons: time taken from Must; a second path
   to test.
3. **AI required.** Rejected by BR-03.

## Decision

- Checks: option 1. Checks on the entered values and checks on the generated file are in the same list and
  run in the same server command, so a route cannot skip them. The engine knows nothing about specific rules.
- An acknowledgement is stored with a hash of the values it relates to; a different hash makes it void (BR-39).
- AI: option 1. Every candidate and proposal carries its origin (typed, comparison, reused from a file,
  computed; later rules and AI) and its evidence. The confirmation step and the summary depend on that
  shape, not on who produced it.
- An interface for sources is introduced with the second source (N1 or N5). The LLM port arrives with N7 and
  is registered only when a key is present; the key is optional in environment validation.

## Consequences

- In P0 the summary states that AI proposed nothing (BR-41), and the final `PRODUCT.md` must explain the
  choice (`challenge/BRIEF.md:76`, `:100`). Moving N7 earlier remains the user's call (discovery, staging choices).
- No source interface exists in P0; adding the second source includes introducing it.
- Check order is part of the behaviour and is covered by tests.
