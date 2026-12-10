# 0005 — Phase 5 plan: review, QA and delivery

Status: approved by the user on 2026-12-10 and executed (review `docs/reviews/0004-build-20261210-1620.md`, QA `docs/qa/0004-build-20261210-1636.md`). Deadline 18:00; phase 5 was budgeted 16:15-17:30. Two names differ from the table below: the review and QA reports follow the skills' naming, and this file was renamed in step 6.

## Context

Phase 4 closed at 15:45 with the Must journey plus N1 and N2 on `main` (`c1e5117`, 27 commits, nothing pushed).
This phase proves what was built (review, QA on Docker), produces the Bayside contract through the app, and
writes the two documents the brief asks for (`challenge/BRIEF.md:67-80`). Code is frozen: the only code changes
allowed are fixes to important findings that break a delivered AC, each with a regression test.

## Resume (verified at 15:55, read-only)

- `main`, clean, no upstream, no stash. `f923740..HEAD` = 21 commits. Every author and committer is
  `Droplink Performance <…@users.noreply.github.com>` (27 of 27).
- `pnpm typecheck` exit 0. `pnpm test` exit 0: 128 server tests (16 files), 28 web tests (4 files).
  Not run yet in this session: `pnpm lint`, `pnpm format:check`, `pnpm build`, Docker.
- No `docs/reviews/`, no phase 5 QA, no `deliverables/`, no `README.md`, no `PRODUCT.md`.
- Tools present: Docker 29.10, LibreOffice 24.2 (`soffice`), `pdftotext`, `@superdoc/sdk` 2.36 (server dev
  dependency, used by `server/test/contracts/reopen.superdoc.test.ts`). Nothing listens on 3100.
- Plan and code agree, with one correction requested by the user: the box started 06:39, not "about 07:08"
  (`docs/plans/0004-build.md:66`).

## Decisions taken with the user in this planning turn (user-confirmed)

- The discarded first attempt is left out of PRODUCT.md completely.
- Time accounting reports: (1) elapsed from 06:39 to the end of this phase, per phase; (2) elapsed minus the
  recorded pause 12:07:12-14:28 (2h21, the phase 4 session waiting for a Bash approval), which is the number
  comparable to the 6-hour box; (3) AI active time from the session files, with a 2-minute and a 10-minute cap
  per gap, as context only. The Review screen slipped from 12:16 to 14:29 because of the pause, not the work.

## Blocker to settle at approval: the session files

My read of `ai-history/raw` (the sibling folder, outside the repository) was **blocked by the interview guard
hook** ("session transcripts and their backups must stay unedited"). I did not retry or work around it.
Consequence and proposal:

- I write `docs/qa/phase5/ai-active-time.mjs` (plain Node, no dependency, read-only, prints timestamps and
  totals only, never message content) from the documented JSONL shape (`timestamp`, `type`, `isMeta`,
  `message.content`): confidence `inferred`, since I cannot open a real file. I test it on a small synthetic
  fixture and it prints event-type counts so a wrong assumption shows.
- **You run it** (`node docs/qa/phase5/ai-active-time.mjs <path to ai-history/raw>`), and I copy the printed
  numbers into PRODUCT.md tagged `observed (user-run)`. The 06:39 start and the 2h21 pause are `user-confirmed`
  unless the script output shows them.
- This phase's own session is still being written and is not in `ai-history/raw` yet. PRODUCT.md will give
  phases 1-4 from your run and state that phase 5 is added after the export, in a commit marked
  "after the time box". If you prefer to let the guard allow read-only access instead, say so at approval.

## Steps (in the order given; one commit per step, Conventional Commits, no push)

| # | Step | Output | Commit | Target |
|---|---|---|---|---|
| 1 | `/review`, scope `f923740..HEAD`, against plan 0004, AC-M1..M12, N1, N2 (`docs/product/discovery.md:143-166`), ADR 0001-0005, CLAUDE.md. Two read-only reviewers in parallel (architecture-reviewer; correctness and AC coverage), findings verified by me before they count | `docs/reviews/0005-phase5-review.md`: findings with `path:line`, severity, verdict, AC coverage matrix, known limitations | `docs(review): …`; each fix is its own `fix(scope): …` with a regression test that fails before it | 16:15-16:40 |
| 2 | `/qa` on Docker, see below | `docs/qa/phase5/README.md` + evidence | `docs(qa): …` | 16:40-17:05 |
| 3 | Bayside contract from the QA journey | `deliverables/Subcontract NB-2026-047-SC-006 - Bayside Concrete Co.docx` | `chore(deliverables): …` | 17:05-17:08 |
| 4 | `README.md` | as listed in the request; only commands executed in this session | `docs(readme): …` | 17:08-17:15 |
| 5 | `PRODUCT.md` (one to two pages, the brief's five points, short notes) + the 06:39 correction in `0004-build.md:66` | `PRODUCT.md`, `docs/qa/phase5/ai-active-time.mjs` | `docs(product): …`, `docs(plan): correct the start of the time box` | 17:15-17:30 |
| 6 | Housekeeping | renames, scan report | `docs(plans): rename the phase plans` | 17:30-17:37 |
| 7 | Final report in chat (not a file), then stop | checklist against `BRIEF.md:67-80` | — | 17:40 |

This runs about 10 minutes into the 17:30-18:00 buffer. Degradation order if step 2 is not done by 17:10: fewer
browser edge cases (they stay covered by executed HTTP calls and tests), never the Bayside file, README or
PRODUCT.md.

### Step 1 rules

- Fix timebox: 30 minutes in total, clock stated in the report. A fix qualifies only if the finding is
  important **and** breaks a delivered AC. Everything else is recorded as a known limitation with its reason.
- After any fix: `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm test`, `pnpm build`, output quoted.

### Step 2 method

- Environment: after step 1 is committed, `git clone` the repository into the session scratchpad as `cc-qa5/`
  and run the literal `docker compose up --build` there. This gives a new compose project, so a **fresh volume
  without deleting any existing one**, and it proves the tracked tree alone builds and runs (what the
  interviewers get). Health: `curl -fsS http://127.0.0.1:3100/api/health`. No seed script.
- Timed journey Home → Simulated sent in the built-in browser, with pasted notes (N1) and send (N2). Timestamps
  from `date` at start and end. Reported as automation speed, not a measure of a person. Uploads are set on the
  page's own file input by script, as in phase 4 (`docs/qa/phase4-journey/README.md:7-8`).
- Matrix, one row per case with command and output, verdict PASS / FAIL / BLOCKED from executed output only:
  - Happy: AC-M1, M3, M4, M5, M6, M12, N1, N2 in the browser and on the downloaded bytes.
  - Edge and error by `curl` against the same container: AC-M2 (both refusals), AC-M7 (empty blank, retainage
    unconfirmed, completion before start, number equal to an uploaded file's), AC-M8 (warning, acknowledgement
    cleared on change), AC-M9 (Ready → change → Draft, earlier file not current), N1 (nothing stored before
    confirmation; reordered second deal; unlabelled prose gives nothing), N2 (send refused from Draft, double
    send gives one delivery, locked after send, download kept), Problem Details with `x-correlation-id`.
  - Not reachable in the running app, verified by executed tests and reported as such: AC-M7 "integrity fails
    with a tampered file" (writer fake), N2 failure path. AC-M10 (each file as baseline, second deal): executed
    tests, plus extra compose projects with a Gulfstream and a Summit Ridge baseline if the clock allows;
    otherwise the row says exactly what ran.
  - AC-M11: container environment listed, no AI key or AI dependency.
  - Regression: `f6b0d82` (no baseline value in the Deal preview), `7700fd0` (stepper), `659f78f` (origin kept),
    `eaa98f2` (amounts and dates as written).
- Bayside file checks: `unzip -l`, every part searched for each Palmetto value (name, address, signer, title,
  licence, amount in figures and words, number, dates) and for leftover `[label]`; `docProps/core.xml` title;
  file name. Reopen with the SuperDoc SDK (same calls as `reopen.superdoc.test.ts`, on the real downloaded
  file). `soffice --headless --convert-to pdf` with a throwaway profile in the scratchpad, then `pdftotext`
  and the same search, plus page count against the Palmetto baseline converted the same way.
- Screenshots to `docs/qa/phase5/`. Phase 4 could not save the last one (permission rule). If saving is denied
  again I try `google-chrome --headless --screenshot` against the running app (already installed, no new
  dependency); if that fails too, PRODUCT.md uses the existing phase 4 screenshots and the gap is reported.
- End: `docker compose down` in the clone. Volumes are kept and listed; nothing is removed.

### Step 3

The file is the one generated by the app in the step 2 journey. The bytes are fetched from the app's own
download endpoint (the URL behind the Download button) and their SHA-256 is compared with what the browser's
download link returns. No script writes or edits the document. If the app's own file name differs from the
requested one, I report both and save under the requested name.

### Step 5 content

Five points exactly as in `BRIEF.md:72-77`: problem and for whom (Renee acts; Marcus and Priya are stakeholders
who do not act); flow screen by screen with 4 to 6 screenshots from `docs/qa`; not built and why (N3-N10,
login and roles, counsel approval, real email and e-signature, PostgreSQL, Redis; each with reason and prepared
path, e.g. the repository ports of ADR 0005); AI in the product (none in P0 by choice; N1 rule-based and always
confirmed; N7 is where optional AI goes, always confirmed); risks and measures (time to first Ready contract,
edits after Ready, warnings acknowledged versus fixed, detection misses). Short notes: SuperDoc for viewing,
our own generation (ADR 0003); the four catalog fields and why (`discovery.md:72`); time accounting as decided
above, with the actual end time from `date`; code frozen, later fixes marked "after the time box".
No mention of the first attempt.

### Step 6

- `git mv`: `pasted-content-id-05f0-…` → `0001-discovery-plan.md`, `pasted-content-id-b349-…` →
  `0002-architecture-plan.md`, `pasted-content-id-84b8-…` → `0003-design-plan.md` (mapping verified from each
  file's title). **This plan file** is a fourth `pasted-content-id-*` file: I rename it to
  `0005-review-qa-delivery-plan.md` in the same commit. References found so far: none by file name
  (`git grep`), two by folder (`CLAUDE.md:6`, `discovery.md:378`), both still valid.
- Scan of tracked files (`git grep` over the tree, plus `git log -p` for history): absolute local paths,
  e-mail addresses other than the noreply identity, token and key patterns. Report only; history is not
  rewritten. Fixes to current files only if you say so.
- Author and committer of every commit; `git check-ignore -v data node_modules` (already verified ignored).

## Out of scope

Push, `ai-history/`, the recording, any Next item, any refactor, any dependency, deleting Docker volumes or the
two merged local branches, editing session files.

## Risks

- Clock: 80 minutes of work for a 75-minute phase; the buffer absorbs it, the degradation order above applies.
- The AI active time depends on a script I cannot test on real session files (see the blocker).
- A review finding that breaks an AC and does not fit the 30-minute fix box is delivered as a FAIL in QA and a
  stated limitation, not hidden.

## Definition of done

`pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm test`, `pnpm build` green on the final `main`;
Docker healthy from a clean clone; review and QA reports committed with executed evidence; the Bayside `.docx`
committed; README and PRODUCT.md committed; plans renamed; final report delivered; no push.
