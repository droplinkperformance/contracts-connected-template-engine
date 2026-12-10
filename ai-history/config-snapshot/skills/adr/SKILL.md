---
name: adr
description: Record an architecture decision as a short ADR in docs/adr, with context, options considered, decision and consequences.
when_to_use: When a relevant technical decision is made or changed (architecture, data store, library, trade-off accepted, requirement interpretation).
argument-hint: "<decision title>"
---

# Architecture Decision Record

1. Find `docs/adr/`. Create it if it does not exist. Number the new file after the highest existing one: `docs/adr/NNNN-<kebab-title>.md` (start at `0001`).
2. Write it in English, under 60 lines, with these sections:
   - **Status**: Proposed / Accepted / Superseded by NNNN
   - **Context**: the problem, the forces and the constraints (including challenge requirements and assumptions).
   - **Options considered**: 2-4 options, each with pros and cons.
   - **Decision**: what was chosen and why.
   - **Consequences**: trade-offs accepted, risks, follow-ups.
3. Only record decisions that were actually made in the conversation. Mark open points as open; never invent rationale.
4. If the decision replaces an earlier ADR, update the old ADR's status to point at the new one.
5. Show the file path at the end.
