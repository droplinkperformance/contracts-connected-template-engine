# Phase 2 plan: architecture and technology (spike, decisions, ADRs)

Status: revision 2, approved by the user and executed. Revision 1 was approved with eight changes; they are
folded in below. No product code, no scaffolding in this phase.

Outcome: spike in `spikes/docx/` (`FINDINGS.md`, 09:48 to 09:55 on 2026-12-10); the matrix was accepted as
proposed, with AD3 option (b) and the answers Q-a no, Q-b confirmed, Q-c agreed, Q-d agreed; TypeScript
pinned to 6.0.3 (R6). Records: `docs/adr/0001` to `0005`, `docs/architecture/overview.md`.

Naming: decisions are AD1 to AD9 (they were A1 to A9 in revision 1; renamed because `discovery.md` already
uses A1 to A12 for assumptions). Ground rules of this phase are G1 to G6. T1 to T4 now mean the technical
backlog items you defined.

## Context

Phase 1 (`docs/product/discovery.md`) fixed the flow, the business rules (BR-01 to BR-53), the P0 scope, the
ordered P1 backlog (N1 to N10) and the success criteria. Phase 2 chooses the architecture and technology for
P0, leaves cheap attachment points for P1 and adds nothing for P2. One unknown drives the DOCX decision: can
SuperDoc write the output under the integrity rules (BR-36f, BR-40, BR-52, BR-53), or is its role showing
the document. A spike answers that first. Business rules are not reopened; a rule that blocks a decision is
raised as a question.

## Ground rules (user-confirmed)

- G1 Time box about 40 minutes: spike 15 (hard stop), proposal 10, records 15. The extra 15 minutes come
  out of the Next allowance of phase 4 (25 becomes 10); the table in `discovery.md` is updated in the commit.
- G2 Spike order: headers, footers and document properties first. Whatever is not verified at the hard stop
  goes into the ADR as an open risk, never as an assumption.
- G3 About five grouped ADRs.
- G4 Spike scripts and `FINDINGS.md` are committed as evidence. `spikes/` is outside the product workspace
  (no product lint, typecheck, tests or CI). `FINDINGS.md` records the exact re-run command and the SuperDoc
  version tested.
- G5 The revised decision matrix and the remaining risks are shown to you before anything is written.
- G6 Versions are verified only for what P0 uses.

## What is known

Sample files (verified: `unzip -l`, `unzip -p`, read-only Python comparison over `challenge/docs/*.docx`):

- K1 One XML skeleton: with the content of every `<w:t>` removed, `word/document.xml` hashes identically in
  the three files (`1d2b60b14c28`). 49 paragraphs, same run count per paragraph, two tables.
- K2 In the body every per-deal value is a whole run.
- K3 In the header and footer the value is part of a run (`\t\tSubcontract No. NB-2026-047-SC-005`,
  `\tProject: <name>`); the footer run has three `<w:t>` separated by `<w:tab/>`.
- K4 The footer has complex fields PAGE and NUMPAGES (`fldChar`) with cached results "1" (F12).
- K5 Heavy direct formatting (`<w:b w:val="0"/>`, `<w:u w:val="none"/>`), `stylesWithEffects.xml`,
  `customXml/*`, a thumbnail: many places where a re-serialising writer could alter markup (hypothesis).
- K6 `docProps/core.xml`: `dc:title` = `Subcontract <number>`; created and modified fixed at 2013.
- K7 No content controls, bookmarks, tracked changes, comments or footnotes.
- K8 One sample value needs XML escaping (`Palmetto Drywall &amp; Framing Co.`).

Tooling (verified: version commands, `npm view`, `nodejs.org/dist/index.json`):

- K9 Local: Node 26.13.0 (26 is LTS "Lithium"; latest 26.15.0), pnpm 12.18.0, LibreOffice 24.2.7.2,
  Docker 29.10.1. No `.gitignore` and no tooling in the repository yet.
- K10 P0 packages, latest on npm: typescript 7.0.2, fastify 5.12.8, zod 4.6.7, vue 3.5.47, vite 8.4.2,
  tailwindcss 4.3.5, vitest 5.1.2, @playwright/test 1.65.2, eslint 10.16.0, prettier 3.10.2, pino 10.4.0.
- K11 SuperDoc packages (all AGPL-3.0): `superdoc` 2.39.0 (browser editor), `@superdoc/sdk` 2.36.0,
  `@superdoc/vue` 2.7.0, `@superdoc/cli` 0.59.0. The SDK pulls a native host binary through optional
  dependencies; `@superdoc/sdk-linux-x64` and `@superdoc/sdk-linux-arm64` 2.36.0 both exist.
  Correction to revision 1: the `@superdoc-dev/*` names I checked first are the older line; the Vue wrapper
  exists as `@superdoc/vue`.

SuperDoc documentation (reported by a read-only documentation search; "documented" means seen in
docs.superdoc.dev, not yet run here):

- S1 v2 has no editor constructor for Node. Headless use is `@superdoc/sdk`: `SuperDocClient` starts a
  host process; `client.open({ doc })`, `doc.save({ out, force })` (`/agents/automation/node-sdk`,
  `/editor/migrate-from-v1/removed-apis`).
- S2 Search is `doc.query.match` (contains or regex, `require`, ranges); edit is `doc.replace({ target,
  text })`. Replacement text cannot contain tabs or line breaks (`/document-api/reference/query/match`,
  `/document-api/reference/replace`). Whether run formatting is kept: not found.
- S3 Header and footer are separate "stories": a query covers the body unless `in` names a story
  (`/document-api/query-content`). Replace inside a header or footer was seen only in source, not in a
  documented example. Edits overlapping field content can be refused (`text-range-in-field`).
- S4 `documentProperties.get/update` cover title, subject, author, keywords, description
  (`/document-api/reference/document-properties/update`). `/resources/word-compatibility` says the
  opposite; the documents conflict. Effect of export on `modified` and `app.xml`: not found.
- S5 Export: untouched parts can be copied from the source; edited parts are re-serialised; lossless
  output is not guaranteed for every unknown element (`/editor/docx-support`,
  `/resources/how-superdoc-works`).
- S6 Browser: `documentMode: 'viewing'`, and `superdoc.ui.decorations.highlight` draws on-screen
  highlights that never reach the exported file (`/editor/document-modes`,
  `/editor/custom-ui/review-highlights`).
- S7 Open issues by title only (bodies not read): #4121 UI search misses header/footer text; #4128
  Document API cannot find text in header/footer text boxes.

## Step 1: spike (15 minutes, hard stop)

Location: `spikes/docx/`, own `package.json`, lockfile and `.gitignore` (`node_modules`, `out/`), not a member
of any workspace. Inputs are read from `challenge/docs/` and never modified.

Dependencies installed only there (approved with this plan): `@superdoc/sdk` 2.36.0 (it downloads and runs
SuperDoc's native host binary for this platform), `superdoc` 2.39.0 only if E7 runs, and one zip library
(`fflate` 0.8.4, MIT) for the direct-edit alternative. Nothing from the project is sent anywhere.

Experiments, in this order:

| # | Question | Method |
|---|---|---|
| E1 | Does the SDK open the three real files? | `client.open`, extract text of body, header, footer |
| E3 | Can the SDK replace values in header and footer (then body)? | `query.match` with `in` per story, `replace`; Palmetto values to Bayside values |
| E4 | Can the SDK write `dc:title`? What else changes in the properties? | `documentProperties.update`, then diff `core.xml` and `app.xml` |
| E5 | Alternative: direct edit of the Word XML | Unzip, replace inside `<w:t>` (whole run and inside a run), set `dc:title`, re-zip |
| E6 | Does each output reopen without Word? | Own extractor; SDK `open`; `soffice --headless --convert-to pdf` |
| E2 | What does an unchanged SDK round trip alter? | Open, save, no edits |
| E7 | Does SuperDoc show the file in the browser with blanks highlighted in place (BR-17)? | Minimal static page, `documentMode: 'viewing'`, decorations; built-in browser, screenshot and console |

E7 is mandatory if E2 or E3 show SuperDoc should not write the output; otherwise it runs only if time
remains. If E1 is not running after 5 minutes, that is recorded and the spike moves to E5.

Checks applied to every output of E3, E4, E5 and E2 by one `verify` script (it is the first sketch of the
product's verifier and reads the generated file itself):

- C1 Which package parts changed, appeared or disappeared (per-part SHA-256).
- C2 Textual: visible text outside the replaced values is identical, per part.
- C3 Structural and formatting markup: the XML with text content removed is identical, per part.
- C4 PAGE and NUMPAGES: the `fldChar` / `instrText` sequences are unchanged.
- C5 XML escaping: a value containing `&`, `<`, `>`, `"` and `'` is written as well-formed XML and reads
  back as exactly the same string.
- C6 Occurrences that must not change: Northgate's values; the project number `NB-2026-047` where reuse is
  authorised while `NB-2026-047-SC-005` is replaced everywhere (whole-value comparison, BR-36f).
- C7 Leftovers: every old Palmetto value searched in every part, including `core.xml` and `app.xml`.

Only if time remains: a value split across runs (synthetic variant written to `out/`), and a much longer
value.

Report in chat and in `spikes/docx/FINDINGS.md`: what works, what does not, command and output for each
claim, tagged `verified`, `observed` or `inferred`; versions tested; the command to re-run; the list of
what was not reached, as open risks.

## Step 2: decision matrix (revision 2)

"Fixed" means you decided it in your review; I record it and add only consequences. "Spike" means the
recommendation is made after the evidence. "Proposed" is my recommendation, waiting for your decision.

| # | Decision | Status | Content |
|---|---|---|---|
| AD1 | Stack and run command | Fixed | TypeScript strict, Node 26 LTS, pnpm, Fastify, Zod, Vue 3 Composition API + Vite, Tailwind (shadcn-vue only if it saves time), Vitest, one Playwright happy path, ESLint, Prettier, Pino. OpenAPI from Zod only if nearly free. `docker compose up --build` is the one documented command: health check, named volume, env validation at start, ports bound to 127.0.0.1. `pnpm dev` is the development loop |
| AD2 | Architecture | Fixed, layout proposed | Modular monolith by business context. Commands and queries separated, one handler per use case with explicit input and output DTOs, thin routes, explicit composition root, interfaces only at real boundaries; no mediator, no generic repository, no base classes. Proposed contexts: `standards` (bring in files, detect, classify, approve), `contracts` (fill, check, generate, Ready, download), `documents` (reading, writing and verifying Word packages, used by both), `delivery` (arrives with N2). Each context: `domain`, `application/<use-case>`, `infrastructure`, `http`. Handlers expose `execute(request, { signal })`; expected failures are `Result` values with stable codes, mapped once to Problem Details with a correlation id. Import boundaries enforced by an ESLint rule run in `pnpm lint` (no extra dependency) |
| AD3 | Who writes the Word file | Spike | Options: (a) SuperDoc SDK writes on the server; (b) direct edit of text nodes on the server, SuperDoc shows the document in the browser; (c) direct edit in P0, SDK as the planned route for values split across runs. In every option the verifier is our own code and reads the generated bytes, so the writer can be replaced without touching the checks. Criteria: C1 to C7 per writer, header/footer reach, properties, behaviour next to fields, and the cost of a native process inside the container |
| AD4 | Validation checks | Proposed | An ordered list of check objects, each a pure function returning findings with ERROR, WARNING or INFO. Checks on the entered values and checks on the generated file are in the same list and run in the same server command; the route cannot skip them. An acknowledgement is stored with a hash of the values it relates to, which gives BR-39 invalidation. N4 adds entries |
| AD5 | Optional AI | Proposed | No LLM code in P0. Every candidate and proposal carries its origin (typed, comparison, reused from a file, computed; later rules, AI) and its evidence: the confirmation step and the summary depend on that shape, not on who produced it. An interface for sources appears with the second source (N1 or N5), the LLM port with N7, registered only when a key is present; the key is optional in env validation |
| AD6 | Persistence | Fixed, details proposed | Repository ports per aggregate (standards, contracts) and a store for files; no generic repository. P0 adapter: JSON and files on the volume, write to a temporary file then rename, standards written once, snapshots append-only. One suite of repository contract tests that any adapter must pass, so T2 (PostgreSQL + Drizzle) can be judged by the same tests |
| AD7 | "Regenerates and reopens" without Word | Proposed | At run time: the verifier reads the generated file back (BR-42). In automated tests: a second, independent reader opens it (SuperDoc SDK if E6 supports it). In QA: LibreOffice headless conversion and one manual open, the application named. LibreOffice is not in the container. Nothing is reported as "opens in Word" unless it was opened in Word |
| AD8 | OQ5: what integrity covers | Proposed, bounded by spike | Four levels, stated separately wherever integrity is shown. Textual: enforced, ERROR. Structural (parts, paragraphs, runs, tables, fields, relationships): enforced, ERROR. Formatting markup (run and paragraph properties, style parts): enforced only if the chosen writer leaves it untouched in the spike; reported as "formatting markup unchanged", never as "looks the same". Rendered (pagination, line breaks, fonts): not claimed, checked by hand in QA. Fingerprints: a content fingerprint over sorted part names and part bytes identifies the business output and is reproducible; the package SHA-256 of the stored file is recorded too and may differ between runs (ZIP timestamps and metadata). Unsupported structures (a value split across runs, a value inside a field, tracked changes) are detected and reported when the standard is created; the leftover check also searches text joined across runs and fails closed when a value was not replaced |
| AD9 | Tests | Proposed | Domain: unit tests. Use cases: fakes for the ports. `documents` adapter: the three real files, each as baseline, Bayside and a second deal (SC2, SC3, SC4, SC8), plus a tampered file (AC-M7). Repositories: the contract suite. HTTP: Fastify `inject` for every server-side refusal. One Playwright happy path. Import boundaries in lint |

Also fixed by you, recorded in the overview:

- Simulated delivery is its own use case behind an `EmailProvider` port, independent of generation and
  download; first adapter a fake writing to an outbox; no external delivery in any case (BR-46). My reading,
  for you to confirm: the port and the use case are created when N2 is built, not in P0.
- Redis has no port and is not in P0.

Extension points mapped to P1 only: origin-tagged candidates and proposals (N1, N5, N7); the check list
(N4); contract states after Ready and the `delivery` context (N2); repositories keeping more than one
standard and snapshot (N9, N10); another output of the summary (N3). Nothing for P2.

Questions that come with the proposal (business rules stay closed):

- Q-a OQ7: should `modified` change at generation.
- Q-b A longer value that moves a line or page break: confirm it is not an integrity failure.
- Q-c BR-30 says the scope description is exactly what Renee pastes. If she pastes line breaks, the Word
  file would need new structure inside a blank, and SuperDoc's `replace` refuses line breaks (S2). Proposal
  to discuss: P0 accepts one paragraph and reports line breaks as an invalid value, instead of altering them.
- Q-d The reading of "delivery arrives with N2" above.

## Step 3: records (after your decisions)

1. ADRs with `/adr` in `docs/adr/`, each with context, options, decision, consequences and open risks:
   (1) stack and run command [AD1]; (2) architecture and use cases [AD2]; (3) Word processing, integrity
   levels, leftover check, reopen verification, OQ5 [AD3, AD7, AD8]; (4) checks and optional AI [AD4, AD5];
   (5) persistence and delivery boundary [AD6].
2. `docs/architecture/overview.md`:
   - layers, contexts and modules; data flow from upload to Ready; composition root;
   - extension points mapped to N1 to N10; what is deliberately absent for P2;
   - safety at the edge: upload limits (size, count, type), safe ZIP extraction (entry count, per-entry and
     total uncompressed size, entry names), XML parsing with DTDs and external entities refused, structured
     errors, logging without contract content, timeouts on requests and on document processing;
   - test strategy per layer with the real fixtures and a second deal [AD9];
   - technical backlog, separate from the product backlog, in order: T1 Mailpit + Nodemailer adapter;
     T2 PostgreSQL + Drizzle adapter (migrations, constraints, transactions, compose service with health
     check); T3 GitHub Actions (lint, typecheck, tests); T4 Redis extraction cache (only with a before/after
     measurement; keys by document fingerprint and processing version; never the source of truth, never
     required to generate a contract). Each with value, acceptance criteria, effort, dependencies and the
     extension point it plugs into. In phase 4 they come after Must under the same cut-off rule as N1 to
     N10; phase 4 decides the interleaving.
3. `docs/product/discovery.md`: mark OQ5 answered with a link to its ADR; update the time budget (G1).
4. Commits, no push: `chore(spike): add docx spike scripts and findings`, then
   `docs(architecture): record phase 2 decisions and overview`.

## Out of scope

Product code, scaffolding, CI, screens (phase 3), the implementation plan (phase 4), any change to business
rules, anything for P2 items.

## Remaining risks

- R1 SuperDoc headless is a native process, not a library call. If it writes the output (AD3 a), the
  container must carry the binary for the reviewer's CPU (both Linux builds exist, K11; running them in a
  container is untested), and the server needs timeouts and process supervision around it.
- R2 Header and footer replace through the SDK is documented for search only (S3), with open issues nearby
  (S7). Tested first in the spike; if not reached, an open risk in ADR 3.
- R3 The properties documentation conflicts (S4). Tested in E4.
- R4 SuperDoc `replace` refuses tabs and line breaks (S2): see Q-c.
- R5 Stack breadth against the clock. Phase 4 has 90 minutes for Must. Container setup, Tailwind, ESLint,
  Prettier, Pino, env validation and Playwright take a share of that before any business rule is built;
  my estimate is 25 to 35 minutes (inferred, not measured). Proposed order of sacrifice if Must is at risk:
  OpenAPI and shadcn-vue are not started; the Playwright path is replaced by the HTTP-level happy path
  already in AD9; ESLint keeps only the recommended preset plus the boundary rule. The compose command stays.
- R6 TypeScript 7.0.2 is a new major. Whether `vue-tsc` and `typescript-eslint` support it is not verified;
  phase 4 pins the newest major both support and records it.
- R7 The file adapter has no transaction across aggregates. Use cases write the content-addressed file
  first and the aggregate last, so a crash leaves an orphan file, never a Ready contract without its file.
  "Swappable without touching domain or use cases" holds only while no use case needs a cross-aggregate
  transaction; ADR 5 states that.
- R8 The browser package `superdoc` lists broad peer dependencies (yjs, pdfjs-dist, react, liveblocks,
  hocuspocus). Whether they are optional is not verified; E7 or phase 4 finds out.
- R9 Rendered integrity is never automated. SC5 asks for an open "without a repair prompt": on this machine
  that is LibreOffice unless you open the file in Word yourself.
- R10 AGPL-3.0 is fine for a local prototype (`BRIEF.md:52`); ADR 3 records it as a constraint for a real
  deployment.
- R11 Time of this phase: if the records step overruns, the overview is shortened before an ADR is dropped.

## Verification of this phase

- Spike: every claim cites command and output; `FINDINGS.md` has the re-run command and versions.
- ADRs: each decision traceable to BR, AC or N identifiers, each open risk listed.
- `git status` clean after the commits; `git log` shows them; nothing pushed; no product code.

## Definition of done

Spike report delivered; matrix decided by you; five ADRs and `docs/architecture/overview.md` written, with
the technical backlog; `discovery.md` updated for OQ5 and the time budget; two commits; no product code.
