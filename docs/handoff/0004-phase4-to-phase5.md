# Phase 4 → phase 5 handoff

Written 2026-12-10, about 15:30, updated 15:45 (phase 4 closed early; the planned hard end was 16:15). Branch `main`, nothing pushed. Phase 5 (review and QA)
**starts now, in a new session, instead of at the planned 16:15** (it still ends by 17:30): run `/resume`, then `/review` and `/qa` against plan 0004 and AC-M1..M12.

## Delivered (one commit per slice or fix, on `main`)

| Area | Commits | Proof |
| --- | --- | --- |
| Slices 1-5: Word read/write/verify, detection, standard, deal values and checks, generate, Ready, download | `37cf9cb`..`a267dfd` | Server tests (HTTP happy path, every refusal, Problem Details, SDK reopen) |
| Slice 6: Review screen | `3d4d7b1`, `30d209f` (SuperDoc highlights) | `web/test/review.test.ts`; highlight marks counted in the browser |
| Slices 7-8: Home, Standard steps, Fill in the deal, Ready, change-a-Ready dialog | `b4145d0`, `56621e3`, `cc2f09e` | `web/test/standard.test.ts`, `web/test/deal.test.ts` |
| Deal preview is this contract (labels while empty), never the baseline company's values | `f6b0d82` | `journey.http.test.ts` (draft has no Palmetto value), `deal.test.ts`; browser: 27 empty labels, no "Palmetto" |
| Stepper shows Standard done on the approved standard | `7700fd0` | `standard.test.ts` (Stepper) |
| N1 paste deal notes (P1, approved by the user after the 15:00 report; started 15:13, green 15:17) | `10f98b7` | `server/test/contracts/notes.test.ts` (brief paragraph: 10 fields; reordered second deal; unreadable text gives nothing), HTTP tests (nothing stored before confirmation; origin and source text recorded), `deal.test.ts` (only ticked proposals are sent) |
| Origin kept when a field is left unchanged | `659f78f` | `deal.test.ts` regression (fails on the old line) |
| Note proposals show amounts and dates as written (BR-02) | `eaa98f2` | `deal.test.ts` (shown "$638,000.00" and "July 13, 2026"; saved values stay `638000.00` and `2026-07-13`) |
| N2 simulated send (the user's decision at 15:15; built from the discovery rules without a separate plan) | `af89968` | `server/test/delivery/send.http.test.ts` (fictional recipient, message and attachment shown; one delivery for repeated and for concurrent submissions; locked; download kept; Draft and unconfirmed refused; failed attempt recorded, contract stays Ready), `server/test/delivery/outbox.test.ts` (local outbox only, non-fictional recipient refused), `deal.test.ts` (send only after confirming; Simulated sent shown, no change or send action). Docker: a double-clicked Send gave one outbox message, a later curl re-send none; a change was refused with `contracts.locked`; download 200 |
| Journey evidence | `ecf102f` + this commit | `docs/qa/phase4-journey/`, `docs/qa/phase4-journey-paste/` |

Checks at `659f78f`: `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm build` green; `pnpm test` 121 server
and 25 web tests pass. Docker: `docker compose up --build` healthy, `/api/health` ok.

## Journey times (Docker, fresh volume, no seed script, built-in browser driven by the agent)

- Typed journey, Home to downloaded `.docx`: **2m46s** (14:57:35-15:00:21).
- Paste journey (N1): **6m34s** (15:20:56-15:27:30). Not comparable: about two minutes went to recovering from a
  driving mistake (an extra "Next decision" click reclassified retainage; restored through the UI and verified by
  API), plus a pause to inspect Review.
- Both are automation speed, not a person reading and typing: neither measures the 10-minute target.
- Both downloaded files checked: Word 2007+ package, `dc:title` "Subcontract NB-2026-047-SC-006", Bayside values
  present, no Palmetto name, amount, signer or number in any part, no `[label]` left.

## Known limitations (for phase 5 and PRODUCT.md)

- SuperDoc highlights cover the body only; header, footer and title occurrences are listed in "Also in N places".
- A value equal to fixed wording elsewhere (signer title "Owner") is highlighted there too.
- The Deal preview refreshes when Renee changes section or uses her notes, not on every keystroke.
- N1 rules read labelled notes ("Start:", "Signed by:", "Licence #:" ...) and the brief's "X for the Y project"
  opening. Free prose without labels gives no proposal (by design: nothing is guessed). Proposed dates and amounts
  are shown in stored form (`2026-07-13`, `638000.00`), not as she wrote them; the source text beside each shows
  the original.
- Detection cues are specific to this family of files (stated in plan 0004 risks).
- Uploads in the browser journeys were driven by script (the pane has no file chooser); the app's own file input
  and upload path ran.
- N2: protection against two sends at once is in-process only (one server process; several instances could
  both deliver).
- N2: the recipient (from the signer, `.example` address) and the message are shown for confirmation but cannot
  be edited.
- N2: the failure path (failed attempt recorded, contract stays Ready) is exercised only in tests; there is no
  way to simulate a failure in the app (BR-48b is P2). A retry after a failure is added to the same delivery
  record, not a separate action (BR-47b is P2).
- `no-floating-promises` / `no-misused-promises` (type-aware lint) are not enabled.
- The `/context` check from `/project-setup` is still open.

## Not delivered

- Every other Next item (N3-N10): not started. No Postgres, Redis or Mailpit.

## Left in place

- Docker projects stopped, volumes kept (none removed): `cc-journey_app-data`, `cc-journey2_app-data`,
  `cc-journey3_app-data`, `contracts-connected-template-engine_app-data`. Remove with `docker volume rm` only if
  wanted.
- Local branches `feat/n1-paste-notes` and `feat/n2-simulated-send` (both merged into `main` by fast-forward; can
  be deleted).
- `server/scripts/seed-dev.ts` (dev only, never used by the journeys).
- No push. Nothing outside the repository changed except Docker containers and volumes.

## Final checks on `main` at `af89968` (15:46)

`pnpm lint` clean · `pnpm format:check` clean · `pnpm typecheck` clean · `pnpm test` 128 server tests (16 files) and
28 web tests (4 files) passed · `pnpm build` done. No journey container is running; all volumes are kept.

Not saved: the Simulated sent screenshot of the Ready screen. Copying it from the session's tool-results folder
was denied by a permission rule; it was not worked around. It can be retaken in phase 5.
