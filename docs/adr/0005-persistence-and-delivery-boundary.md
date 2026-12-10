# 0005 Persistence on a local volume behind repository ports; delivery boundary created with N2

**Status**: Accepted (2026-12-10, decided by the user in the phase 2 review)

## Context

- The brief says no database or real email is needed (`challenge/BRIEF.md:63`).
- To keep: approved standards, immutable (BR-24a); contracts; snapshots (BR-42); the approval record (BR-23);
  uploaded and generated files with their fingerprints. N9 and N10 keep more than one standard and snapshot.
- Simulated send is P1 (N2): at most one delivery per confirmed send, every attempt recorded, never a real
  recipient (BR-45 to BR-48a).
- The one run command is `docker compose up --build` with a named volume (ADR 0001).

## Options considered

1. **JSON documents and files on the local volume, behind repository ports.** Pros: nothing to install,
   survives a restart, readable by a reviewer. Cons: no transaction across aggregates, no queries beyond
   load and list.
2. **In memory.** Pros: trivial. Cons: a restart loses the standard and the Ready contract during a demo.
3. **SQLite.** Pros: transactions. Cons: a dependency and a schema the brief says are not the point.

PostgreSQL with Drizzle was not weighed for P0; it is a planned adapter (technical backlog T2).

## Decision

Option 1.

- Repository ports per aggregate (standards, contracts) and a store for files. No generic repository.
- P0 adapter: write to a temporary file, then rename. Standards are written once. Snapshots are append-only.
- One suite of repository contract tests that every adapter must pass, so the PostgreSQL adapter is judged
  by the same tests and plugs in without touching domain or use cases.
- Delivery: an `EmailProvider` port and its own use case, independent of generation and download, are
  created when N2 is built, not in P0. First adapter: a fake that writes to an outbox. Mailpit with
  Nodemailer is a planned adapter (T1). No external delivery in any case (BR-46).
- Redis has no port and is not in P0 (T4).

## Consequences

- The file adapter has no transaction across aggregates. Use cases write the content-addressed file first
  and the aggregate last, so a crash can leave an orphan file but never a Ready contract without its file.
- "Swappable without touching domain or use cases" holds only while no use case needs a transaction across
  aggregates. If one appears, a unit-of-work port is added before T2.
- Data lives in a git-ignored folder mounted as the named volume; removing the volume resets the prototype.
- The technical backlog (T1 to T4) is in `docs/architecture/overview.md`.
