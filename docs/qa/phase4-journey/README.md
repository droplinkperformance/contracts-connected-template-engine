# Phase 4 browser journey (evidence)

Run on 2026-12-10 against `docker compose up --build` (fresh data volume), http://127.0.0.1:3100, with no seed
script. Built-in browser pane, 1331x1265 viewport. Home to downloaded `.docx`: **2m46s** (14:57:35 to 15:00:21).
This is automation speed; it does not measure the 10-minute target with a person reading and typing.

Uploads were driven by script (the pane has no file chooser): the three challenge samples were set on the page's
own file input, so the app's real upload path ran.

| File | Step |
| --- | --- |
| 01-home.jpg | Home, no standard yet |
| 02-bring-in-files.jpg | Your standard: three files in, Palmetto as baseline |
| 03-review-the-blanks.jpg | Review the blanks, card 1 of 2 (retainage) |
| 04-blanks-decided.jpg | Every blank decided, clear matches approved |
| 05-approve-the-standard.jpg | Approve the standard (first run, before the duplicated disclaimer was removed) |
| 06-standard-approved.jpg | Standard approved and locked |
| 07-deal-project-proposal.jpg | Fill in the deal: project details proposed from one file, with its name |
| 08-deal-scope-and-amount.jpg | Scope and amount, amount in words read-only |
| 09-deal-retainage.jpg | Retainage 5% against the standard 10% |
| 10-deal-dates.jpg | Dates; signature dates left empty |
| 11-deal-every-blank-filled.jpg | Every blank filled in |
| 12-review.jpg | Review: file check passed, one to acknowledge |
| 13-review-ready-to-confirm.jpg | Acknowledged and reviewed |
| 14-ready.jpg | Ready, with download |

Downloaded file checked: Word 2007+ package, `dc:title` "Subcontract NB-2026-047-SC-006", Bayside values present,
no Palmetto value, amount or number left in any part.

Known at the time of these screenshots (fixed afterwards in f6b0d82 and 7700fd0): Fill in the deal showed the
baseline's values (screens 07-11), and the stepper did not show Standard as done (screen 06).
