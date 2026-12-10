# PRODUCT: first contract in 10 minutes

## 1. The problem, and for whom

**Renee Castillo** has to send a subcontract to Bayside Concrete today. She has a folder of past Word
subcontracts and no template. If this takes longer than copying the last contract, she goes back to Word.

She is the only person who acts in the product. Two others shaped it without touching it:

- **Marcus** (project manager) wants to see what differs from the standard before anything goes out. Answer:
  retainage is confirmed on every contract, a value that differs from the standard is a warning Renee must
  acknowledge, and a summary shows every value placed and where it came from.
- **Priya** (outside counsel) wants the wording exactly as approved and no AI rewriting. Answer: the product
  changes only the text of the blanks Renee approved, then checks the generated file against her baseline and
  refuses "Ready" if anything else moved.

So the problem I chose: **turn the files Renee already trusts into a standard she approves once, then fill the
blanks for one deal, with proof that nothing else changed.** "Ready to send" means: the real Word file was
generated, read back and checked; nothing is left to fix; every warning is acknowledged; Renee confirmed after
seeing the summary.

## 2. The flow, screen by screen

|                                                                                                                                                                                                                                                                                                                                       |                                                                             |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| **Your standard.** She brings in two or more past contracts and picks a baseline. Comparing them finds what changes per deal. She decides the uncertain ones (retainage: a blank she confirms on every contract, standard value 10%), approves the 17 clear matches together, confirms the wording statement. The standard is locked. | <img src="docs/qa/phase4-journey/03-review-the-blanks.jpg" width="420">     |
| **Fill in the deal.** She pastes her notes; rules propose a value per blank, each with the piece of text it came from, and nothing is used until she ticks it. Project details are offered from the file with the same project. Retainage is never preselected.                                                                       | <img src="docs/qa/phase4-journey-paste/03-notes-proposals.jpg" width="420"> |
| The document beside the form is this contract, with her values in place and labels where a blank is still empty.                                                                                                                                                                                                                      | <img src="docs/qa/phase5/04-fill-in-the-deal.png" width="420">              |
| **Review.** One screen: the file check, the values placed (highlighted in the document), what to acknowledge (5% against the 10% standard), the file name, "AI proposed nothing". Mark as Ready stays off until she acknowledges and confirms.                                                                                        | <img src="docs/qa/phase5/05-review.png" width="420">                        |
| **Ready.** Download the Word file, or send it: a simulated send to a fictional recipient, shown before she confirms. After that the contract is locked. Changing a value of a Ready contract returns it to Draft.                                                                                                                     | <img src="docs/qa/phase5/06-simulated-sent.png" width="420">                |

The contract it produced is in [`deliverables/`](deliverables). In QA the journey from Home to Simulated sent took
3m15s, driven by an agent at automation speed: that does not measure Renee.

## 3. What I did not build, and why

| Not built                                            | Why                                                                       | The prepared path                                                                                 |
| ---------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| N3 downloadable summary, N4 more number checks       | Time; lower value than paste and send                                     | The summary is one query; checks are an ordered list, one entry each (ADR 0004)                   |
| N5 terms that do not vary, N6 standard from one file | Needs detection without comparison; the largest items                     | Today two files are required and the screen says what comparison cannot see                       |
| N7 optional AI proposals                             | Last by choice, see section 4                                             | Every proposal already carries origin and evidence; an LLM port registered only when a key exists |
| N8 company values                                    | Northgate's own details stay fixed wording, which gives the same document | The fourth catalog field is already there                                                         |
| N9 corrected standard, N10 snapshot history          | Not needed for a first contract                                           | Standards are immutable with a fingerprint; Ready snapshots are append-only (ADR 0005)            |
| Login and roles                                      | The brief says to fake it                                                 | Records say "Demonstration user (no login)"                                                       |
| Counsel approval                                     | Priya does not act here; a second actor is a product of its own           | Renee's recorded statement and the automatic integrity result stay separate statements            |
| Real email, e-signature                              | The brief says no                                                         | An `EmailProvider` port with a local outbox; a Signed state is reserved                           |
| PostgreSQL, Redis                                    | JSON files on a volume are enough for one user                            | Repository ports per aggregate (ADR 0005); no cache until a measurement asks for one              |

## 4. AI inside the product

**None, by choice.** Priya forbids AI rewriting and every value in a contract must be traceable to a person or a
file. Finding the blanks is a comparison of Renee's own files. Reading her notes (N1) is rule-based: labelled
lines and the brief's opening sentence, each proposal shown with its source and used only when she ticks it;
unlabelled prose gives nothing rather than a guess. The summary states "AI proposed nothing".

Where AI would go is N7: more candidates on unusual documents and looser notes, labelled as AI-suggested, under
the same confirmation step. It would never write or alter wording, and the journey works without a key.

## 5. Risks, and how I would know it works

- **Detection misses.** Comparison sees only what differs between files, with cues tuned to this family of
  contracts. Measure: blanks corrected or missed per standard.
- **The 10 minutes are unproven with a person.** Measure: time from first file to first Ready contract (the
  product records both moments), for first-time users.
- **A valid but wrong value.** Rules cannot know the deal. Measure: edits after Ready.
- **Warning fatigue.** Measure: warnings acknowledged versus fixed.
- **"Unchanged" is a claim about text, structure and formatting markup, never about the rendered page**, and
  there is no counsel sign-off.
- For the business: share of new customers who send a first contract in week one, and onboarding calls avoided.

Known defects, from the phase 5 review (`docs/reviews/`): if retainage is classified as a plain blank, a value
like `5%` breaks the Deal screen; the simulated send is not safe against a failure between its two writes.

## Notes

- **SuperDoc** shows the documents (browser viewer) and reopens the generated file in tests (SDK). Generation is
  my own code: an edit of the text of approved blanks only, plus a separate verifier on the bytes, because
  "nothing else changed" had to be provable byte by byte (ADR 0003).
- **Four catalog fields added:** Effective Date and Retainage Percentage (both vary per deal in the samples and
  had no field; retainage is the term Marcus named), Subcontractor Notice Recipient (the same person as the
  signer in every sample, but a separate role), General Contractor Notice Recipient (its counterpart, used
  from N8).
- **Time.** The 6-hour box is about my work, so the comparable number is elapsed time minus the recorded
  pause. AI active time is context.

  | Phase                                  | Elapsed                                                     | AI active (2-minute cap / 10-minute cap) |
  | -------------------------------------- | ----------------------------------------------------------- | ---------------------------------------- |
  | 1 Discovery, 06:39 to 09:27            | 2h48                                                        | 0h35 / 1h06                              |
  | 2 Architecture, 09:27 to 10:01         | 0h34                                                        | 0h28 / 0h32                              |
  | 3 Design, 10:02 to 10:58               | 0h56                                                        | 0h38 / 0h53                              |
  | 4 Build, 10:59 to 15:45                | 4h46, of which 2h21 paused                                  | 1h56 / 2h29                              |
  | 5 Review, QA, delivery, 15:45 to 16:48 | 1h03                                                        | 0h42 / 0h48 (measured until 16:43)       |
  | **Total, 06:39 to 16:48**              | **10h09; minus the pause 7h48, which is 1h48 over the box** | **4h19 / 5h47**                          |

  Elapsed includes two long waits: 1h53 in phase 1, where the session waited for my plan review and approval,
  and 2h21 in phase 4 (12:07 to 14:28), where it waited on a permission prompt while I was away. Only the second
  is subtracted as a pause. The Review screen, planned for 12:16, landed at 14:29 because of that pause, not the
  work.

  Why over: discovery and design ran long; the Must journey was complete at 14:54 (5h54 of working time), and I
  then chose to add paste-notes and simulated send; review and QA took longer than budgeted and included one
  fix.

  AI active time sums the gaps between consecutive events inside each turn of the session files and leaves out
  the time before each of my prompts. One gap is capped at 2 or at 10 minutes, because the logs cannot tell a
  long build from waiting for my approval. Waits inside a turn count up to the cap, so the 2-minute figure is
  the closest to AI-only time. I ran it over the exported sessions and the live phase 5 session. To reproduce:
  `node docs/qa/phase5/ai-active-time.mjs <folder with the session files>`.

- Code is frozen after this phase. Any later fix is a separate commit marked "after the time box".
