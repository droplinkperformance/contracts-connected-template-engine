# Discovery: flow, business rules and priorities

Phase 1 of 5 for the take-home challenge "First contract in 10 minutes" (`challenge/BRIEF.md`).
This document is the input for phase 2 (architecture and technology), phase 3 (design and screens) and
phase 4 (plan and implementation). It takes no architecture, technology, infrastructure or screen decision.
The root `PRODUCT.md` is reserved for the final one-to-two page deliverable the brief asks for (phase 5).

Every rule carries a source tag and a priority. Confidence of findings is stated where it is not "verified".

## Goal

Renee goes from her folder of Word subcontracts to a first contract for Bayside Concrete that is ready to
send, in about 10 minutes, alone, without learning platform vocabulary, with legal wording untouched and
every sensitive deal term deliberately confirmed.

## Personas

| Persona | Role in the flow | What they need | How the flow answers |
|---|---|---|---|
| Renee Castillo, Operations Manager, Northgate Builders | The only actor | Faster than copying the last contract in Word; no jargon (`BRIEF.md:38`) | One guided path; proposals she confirms; plain words |
| Marcus Hale, Project Manager | Stakeholder, does not act | See what differs from the standard before anything goes out (`BRIEF.md:40`) | Sensitive terms confirmed on every contract; deviations as acknowledged warnings; summary of changes |
| Priya Nair, outside legal counsel | Stakeholder, does not act | Wording exactly as approved; AI never rewrites (`BRIEF.md:42`) | Verbatim protection; integrity check that blocks; Renee's recorded confirmation. Limitation: no counsel approval step |
| Contracts Connected Customer Success | Stakeholder | First contract in the first week, without a call (`BRIEF.md:44`) | Self-serve creation of the standard from existing files |
| Luis Ferreira, Owner, Bayside Concrete Co. | Recipient, not a user | Receive the contract | Simulated send only (Next) |

## Flow

1. Bring the Word contracts in: Renee provides past subcontracts and names the baseline.
2. Find the standard: fixed wording, blanks, terms that differ between the files.
3. Confirm the blanks: resolve exceptions one by one, approve the clear matches together, set the standard
   value of each sensitive term.
4. Approve and lock the standard: wording confirmation and approval record.
5. Fill in the deal: enter the values, accept or correct proposals, confirm each sensitive term.
6. Check: errors block, warnings need acknowledgement, information informs; summary of changes.
7. Ready and send: final confirmation, generated Word file, download; simulated send (Next).

Contract states: Draft, Ready, Simulated sent (Next), Signed (Later, never reached by the prototype).

## Business rules

Vocabulary used below. Standard: the locked document made from the baseline. Blank: a place where a value
goes, tied to one catalog field. Sensitive term: a blank Renee marked "confirm on every contract"; it has a
standard value. Standard value: the value Renee approved as usual for a sensitive term (not the document).
Candidate: something detection suggests before Renee decides. Fixed wording: everything that is not a blank.
Old deal value: a per-contract value present in the baseline. Document properties: values stored inside the
Word file but not printed (title, author and so on). Generate: produce the Word file. Download: Renee
obtains it. Snapshot: the confirmed values, acknowledgements, generated file and its fingerprint at the
moment a contract became Ready.

Sources: [Dn] user decision, [Rn] section n of the user's refinement, [Fn] finding, [BRIEF:n] brief line,
[proposed] mine. Priority: P0 Must, P1 Next (backlog item in brackets), P2 Later.

| ID | P | Rule | Source |
|---|---|---|---|
| BR-01 | P0 | Renee performs every step alone. No second-person review or approval. | D1 |
| BR-02 | P0 | Renee never sees platform vocabulary or field codes; blanks carry plain labels. | BRIEF:19 |
| BR-03 | P0 | The whole flow works with no AI available. AI may only propose; it never decides and never writes, rewords or expands contract text. | D6 D13 D16 BRIEF:42 |
| BR-04 | P0 | Nothing enters a standard or a contract without Renee's explicit confirmation. One confirmation may cover several items only if all are displayed. Computed forms are displayed and covered by the Ready confirmation. Every proposal shows where it came from. | D3 D13 D14 |
| BR-05a | P0 | A standard is created from two or more of Renee's past Word subcontracts. | D2 staged |
| BR-05b | P1 (N6) | One file is enough. | D2 |
| BR-06 | P0 | Renee selects exactly one baseline. Other files are comparison evidence only; their wording is never merged in. | D5 |
| BR-07 | P0 | Renee is told plainly what detection cannot see. In P0: a value identical in every uploaded file is treated as fixed wording. | D2 D6 F13 |
| BR-08 | P0 | Every piece of the baseline is either fixed wording or a blank; a blank may be marked as a sensitive term. This covers body, tables, header, footer and document properties. A property holding a deal value is an occurrence of that blank; other properties are unrelated metadata. | proposed R2 F11 |
| BR-09 | P0 | Fixed wording is preserved verbatim. Neither AI nor Renee can change it in this flow. | D4 |
| BR-10 | P0 | A difference between files that matches no catalog field never becomes a blank by itself: it is shown with its source files and the baseline wording is used unless Renee maps it. | D5 |
| BR-11a | P0 | Blanks are found by comparing the files and matching the differing values to the catalog. | D6 staged |
| BR-11b | P1 (N5) | Fixed rules also find candidates in text that does not vary: retainage, payment terms, monetary limits, penalties, deadlines, company details. | D6 |
| BR-11c | P1 (N7) | AI may add candidates. | D6 |
| BR-12 | P1 (N5) | Candidates in unchanged wording start as fixed wording. Renee may switch one to a sensitive term only where a catalog field exists; for the others she is told they stay fixed (custom blanks are Later). | D9 narrowed |
| BR-13 | P0 | A term whose value differs between the files must be classified by Renee before the standard can be approved. | D9 |
| BR-14 | P0 | For each sensitive term the historical values are shown with their source file. The most frequent is a suggestion only. Renee sets and approves the standard value. Frequency never implies correctness or legal approval. | D3 |
| BR-15 | P0 | Each blank maps to one catalog field. The catalog gains four fields: Effective Date, Retainage Percentage, Subcontractor Notice Recipient, General Contractor Notice Recipient (the last one is used from N8). | D7 amended by R3 |
| BR-16 | P0 | Catalog fields the baseline does not use are not asked for. | proposed F4 |
| BR-17 | P0 | Renee sees each blank in place. Clear matches are approved together; uncertain or unmatched ones and sensitive terms are resolved one by one first. She can change which field a blank maps to or turn it back into fixed wording. She cannot create a new kind of blank; only the product extends the catalog. Marking text that detection missed is P1 (N5). | D10 |
| BR-18 | P1 (N8) | Northgate's own details are company values: proposed from the files, confirmed once, not asked per contract. Until N8 they stay fixed wording, which produces the same document. | D8 staged |
| BR-19 | P0 | A value that appears in several places for the same role is one blank; each place keeps its own form (capitals, long date, numeric date). | D11 |
| BR-20 | P0 | The amount in words is computed from the figure and cannot be typed. The retainage wording ("five percent (5%)") is computed from one entry. | D11 |
| BR-21 | P0 | Signature dates are never filled by the platform. This departs from the samples and is stated in the approval record. | D21 F10 |
| BR-22 | P0 | Before approving, Renee confirms that the baseline contains wording previously approved for Northgate. A signed past contract does not imply legal approval. The platform records her statement and never claims legal approval itself. | D4 |
| BR-23 | P0 | The approval record holds: who (the demonstration user, since there is no login), when, baseline file and fingerprint, comparison files, the wording statement, approved blanks, sensitive terms with standard values, detection limits disclosed. | D12 |
| BR-24a | P0 | An approved standard is immutable. Every contract records which standard it was made from (identity and fingerprint). | D12 R3 |
| BR-24b | P1 (N9) | A correction creates a new standard. Previous approved standards and the contracts made from them are preserved and stay readable. | R3 |
| BR-24c | P2 | Advanced standard management: comparing versions, retiring a standard, several standards per company. | R3 |
| BR-25 | P0 | Document integrity and legal approval are two separate statements wherever either is shown. | D4 |
| BR-26 | P0 | A contract is created only from an approved standard. Only approved blanks can receive values. | D4 |
| BR-27a | P0 | Renee types the values of the deal. | D13 staged |
| BR-27b | P1 (N1) | Renee may paste her notes; fixed rules propose a value per blank, each with the piece of text it came from; used only after she confirms. | D13 |
| BR-27c | P1 (N7) | AI may add proposals under the same conditions. | D13 |
| BR-28 | P0 | When the project name matches a project found in her files, its number, location and owner are proposed with the source file named. Renee confirms or corrects. | D14 |
| BR-29 | P0 | The subcontract number is required and typed by Renee. The platform never invents it; it shows the numbers seen in her files as examples. | D15 |
| BR-30 | P0 | The scope description is exactly what Renee types or pastes, shown in place in the clause. | D16 |
| BR-31 | P0 | The Effective Date is required and set by Renee. "Today" is offered, never pre-filled. | D17 |
| BR-32 | P0 | Every sensitive term is explicitly confirmed on every contract. No value is pre-selected; the standard value is shown beside the choice. | D3 |
| BR-33 | P0 | Every blank of the standard is required, except signature dates. | proposed D19 |
| BR-34 | P1 (N8) | Company values are shown on a contract and cannot be changed there. | proposed D8 |
| BR-35 | P0 | Findings have three severities: ERROR blocks and cannot be overridden; WARNING needs explicit acknowledgement; INFO informs only. | D19 |
| BR-36a | P0 | ERROR: a required blank is empty. | D19 |
| BR-36b | P0 | ERROR: a sensitive term is not confirmed. | D19 |
| BR-36c | P0 | ERROR: generation of the Word file failed, or its integrity check failed. | D19 R3 |
| BR-36d | P0 | ERROR: an impossible value (completion before start, amount not above zero, value not valid for its type). | D19 |
| BR-36e | P0 | ERROR: the subcontract number equals one found in an uploaded file. P1 (N4): or one used by another contract produced here (a contract never conflicts with itself). | D19 |
| BR-36f | P0 | ERROR: an old deal value of the baseline appears anywhere in the generated file (body, tables, header, footer, document properties) or in its file name. Exception: the same value confirmed by Renee for the same blank on this contract is authorised reuse (for example the project name). Values are compared whole: project number `NB-2026-047` may be reused while `NB-2026-047-SC-005` may not appear. | D19 R2 F11 |
| BR-37a | P0 | WARNING: a sensitive term deviates from its standard value. | D3 D19 |
| BR-37b | P0 | WARNING: the Effective Date is after the start date. | D17 |
| BR-37c | P1 (N4) | WARNING: the subcontract number does not fit the pattern seen in her files. | D15 |
| BR-38 | P1 (N4) | INFO: project details reused from a named file; values that were computed; limits of detection. | proposed |
| BR-39 | P0 | Acknowledged warnings are stored with the snapshot. An acknowledgement is invalidated when a value it relates to changes. | D19 |
| BR-40 | P0 | The integrity check runs on the generated file itself, by fixed rules. Visible text in body, tables, header and footer may differ from the standard only inside approved blanks. Deal-specific properties must hold the contract's confirmed values. Unrelated properties are not changed by the platform beyond what producing a file unavoidably changes, and any such change is listed in the summary. The check is enforced at generation no matter what the screen showed; the same input gives the same result. | D4 D19 R2 |
| BR-41 | P0 | The summary of changes lists: every value placed and where; its origin (typed, proposed from notes, reused from a file, computed); each sensitive term with standard value and contract value; acknowledged warnings; the integrity result; the wording confirmation relied on; whether AI proposed anything. Shown before Ready. Downloadable form is P1 (N3). | D4 BRIEF:40 |
| BR-42 | P0 | A contract becomes Ready only when: the actual Word file was generated; it was read back successfully; every check ran on that file; no ERROR remains; every WARNING is acknowledged; Renee gave a final confirmation after seeing the summary. A failed generation or integrity check prevents Ready. A snapshot is stored. | D20 R3 |
| BR-43a | P0 | Changing a value of a Ready contract returns it to Draft: its approval for sending is void, affected acknowledgements are invalidated, every check runs again. The earlier file is no longer the current contract and is never sent or offered as current. | D22 R3 |
| BR-43b | P1 (N10) | Earlier Ready snapshots are kept as historical records, marked superseded. | R3 |
| BR-44 | P0 | The Word file can be downloaded once the contract is Ready, independently of delivery. | D20 |
| BR-45 | P1 (N2) | Sending is possible only from Ready. Renee reviews and confirms recipient, message and attached contract. | D20 |
| BR-46 | P1 (N2) | Delivery is simulated; the recipient is explicitly fictional and marked so; no email reaches a real recipient. | D20 |
| BR-47a | P1 (N2) | One confirmed send produces at most one delivery; an accidental second submission has no effect. | D20 R3 |
| BR-47b | P2 | A retry after a failed delivery and an intentional repeated delivery are different, separately recorded actions. | R3 |
| BR-48a | P1 (N2) | Every delivery attempt and its outcome is recorded. | D20 |
| BR-48b | P2 | A failed delivery leaves the contract Ready (needs a way to simulate failure). | D20 |
| BR-49 | P0 | States are distinct and never shown as one another. P0: Draft, Ready. P1 (N2): Simulated sent. P2: Signed. | D20 |
| BR-50a | P1 (N2) | Once Simulated sent, the contract is locked. | D22 |
| BR-50b | P2 | A correction after delivery creates a replacement contract traceable to the original; the original and its delivery history are preserved. | R3 |
| BR-51 | P0 | Signer and notice recipient are separate roles with separate blanks, for each party. On a contract the subcontractor's notice recipient may be "same as the signer" only by Renee's explicit confirmation, which the summary records. | R3 F5 |
| BR-52 | P0 | The generated file's name is built from the new contract's confirmed values, never from the baseline's file name. | R2 F11 |
| BR-53 | P0 | Deal-specific document properties (in the samples, the title "Subcontract <number>") are written from the contract's confirmed values. Unrelated properties are left as they are. | R2 F11 |

How BR-19, D7 and BR-17 fit together: D7 added two catalog fields; separating roles adds two more, so the
catalog gains four (D23). BR-17 restricts Renee, not the product: she cannot invent a kind of blank while
using the flow, while the product may extend the catalog with a stated reason (allowed by `BRIEF.md:96`).

## Must (P0)

Journey: bring in two or more files and pick the baseline; see the blanks found by comparison; resolve
exceptions and approve the mappings; set the retainage standard value; confirm the wording statement and
approve the standard; type the deal (with project reuse offered); confirm retainage; run checks; see the
summary; confirm; contract Ready; download the Word file.

Rules: BR-01 to 04, 05a, 06 to 10, 11a, 13 to 17, 19 to 23, 24a, 25, 26, 27a, 28 to 33, 35, 36a to 36f
(uploaded-file part of 36e), 37a, 37b, 39 to 42, 43a, 44, 49 (Draft, Ready), 51 to 53.

Must acceptance criteria:

- AC-M1 With the three supplied files, an approved standard exists in which every per-deal value is a blank
  tied to a catalog field and retainage is a sensitive term with a standard value Renee set.
- AC-M2 The standard cannot be approved before the wording statement is confirmed and the differing term is classified.
- AC-M3 A contract with the Bayside values (`BRIEF.md:26` plus assumptions A2 to A8) reaches Ready and its Word file downloads.
- AC-M4 In the generated file every occurrence of every blank shows the confirmed value in the right form
  (capitals, long and numeric dates, amount in words, retainage wording); signature dates are empty.
- AC-M5 The generated file has no old deal value in any part, in its properties or in its name, other than confirmed reuse.
- AC-M6 Fixed wording in body, tables, header and footer is identical to the baseline.
- AC-M7 Ready is refused when: a required blank is empty; retainage is unconfirmed; completion precedes
  start; the number equals an uploaded file's; generation or integrity fails (shown with a tampered file).
- AC-M8 5% against a 10% standard value raises a WARNING that must be acknowledged; changing retainage clears the acknowledgement.
- AC-M9 Changing any value of a Ready contract returns it to Draft and the earlier file is not offered as current.
- AC-M10 The same journey succeeds with each of the three files as the baseline and with a second, different
  deal: no Bayside-specific behaviour.
- AC-M11 Everything above works with no AI configured.
- AC-M12 The summary shows values with origin, retainage standard value against contract value,
  acknowledged warnings, the integrity result and the wording confirmation.

## Next backlog (P1), in implementation order

| Order | Item | Rules | Business value | Acceptance criteria | Depends on | Effort |
|---|---|---|---|---|---|---|
| N1 | Paste deal notes, confirm each proposal | BR-27b, BR-04 | Removes most typing; the largest lever on the 10-minute target | Pasting the brief's deal paragraph proposes at least name, amount, start, completion, signer, title, address, licence and project name, each with its source text; nothing is used before confirmation; a differently ordered paragraph for another deal also yields proposals; blanks with no proposal stay empty | Must | M |
| N2 | Simulated send | BR-45, 46, 47a, 48a, 49, 50a | Completes the story to "sent", as chosen in D20 | Send offered only when Ready; recipient (fictional, marked), message and attachment shown and confirmed; one recorded delivery with time and outcome; a second submission adds none; state reads Simulated sent; contract locked; download still available; no real email | Must | M |
| N3 | Downloadable summary of changes | BR-41, BR-44 | Something Renee can forward to Marcus and Priya | A file is available when Ready with the same content as the on-screen summary, including the separate integrity and legal statements; it is replaced when the contract becomes Ready again | Must | S |
| N4 | More number checks and information findings | BR-36e, 37c, 38 | Fewer numbering mistakes; context without blocking | A number used by another contract produced here is an ERROR; an off-pattern number is a WARNING; reuse, computed values and detection limits appear as INFO | Must | S |
| N5 | Candidates in unchanged wording | BR-11b, 12, 17 | Finds deal terms that did not vary and per-deal values identical in all files; closes the F13 gap | On the supplied files the nine candidates of F9 are listed, all fixed by default; retainage is found from one file alone; Renee can mark missed text as an existing kind of blank; she is told which candidates cannot become sensitive terms yet | Must | M |
| N6 | Standard from a single file | BR-05b, 07 | Lowest effort start, as decided in D2 | With any one supplied file every per-deal value is proposed as a blank, the limits are stated, and the journey reaches Ready | N5 | L |
| N7 | Optional AI proposals | BR-03, 11c, 27c | Better recall on unusual documents and notes | With AI configured, extra candidates and proposals are labelled as AI-suggested and need confirmation; without it the journey is unchanged; the summary says whether AI proposed anything; wording is never altered | N1, N5 | M |
| N8 | Company values | BR-18, 34, 15 | A new signer or office is one change, not a new standard | Northgate's name, address, signer, title and notice recipient are confirmed once and shown, not editable, on each contract | N5 | M |
| N9 | Corrected standard, previous preserved | BR-24b | Fixing a mistake without losing history | A new standard can be approved while the earlier one and its contracts remain readable and unchanged | Must | M |
| N10 | Snapshot history | BR-43b | Evidence of what was Ready and when | Earlier Ready snapshots are listed as superseded and can be opened; none can be sent | Must (N2 for sending) | S |

Implementation order is N1 to N10. With the time budget below, N1 to N3 are realistic; the rest is a backlog.

## Later (P2)

- Counsel approval workflow: counsel reviews the standard (fixed wording, blanks, sensitive terms, standard
  values) and approves or rejects; standards and contracts show whether they are "confirmed by Renee" or
  "approved by counsel". Integrity stays a separate automatic statement.
- Second-person review before sending (Marcus).
- Editing, negotiating or redlining clauses.
- Real email delivery; electronic signature; the Signed state.
- BR-24c advanced standard management; BR-47b retries versus intentional repeats; BR-48b failed delivery
  handling; BR-50b corrected contract traceable to the original.
- Custom kinds of blanks, including sensitive terms with no catalog field.
- Login, several users, roles. Inputs other than Word files. Folders with several families of contract.
- Platform-owned numbering and project or company master data.
- AI drafting contract text is excluded on principle, not deferred.

## Dependencies between priorities

- Every Next item depends on the Must journey being complete and validated.
- N6 needs N5 (one file gives nothing to compare). N7 needs N1 and N5 (AI adds to rule-based proposals).
  N8 needs N5 (company details never differ between files).
- N2 introduces Simulated sent and the lock; BR-47b, 48b and 50b (Later) build on N2. N10 builds on BR-43a.
- N9 is the step from BR-24a towards BR-24c.
- Must rules that Next items extend without changing: BR-35 severities (N4), BR-41 summary (N3), BR-17
  mapping approval (N5, N8), BR-49 states (N2).

## Staging choices, assumptions and open questions

Staging choices that narrow an earlier decision for the first delivery (the decision itself stands):

- D2 "one file is enough" is delivered in N6. Must requires two or more files, because comparison is the only
  P0 detection.
- D6 "rules-first detection even with one file" is N5. Must detects only what differs between files (BR-07
  tells Renee). Consequence (F13): uploading only Gulfstream and Summit Ridge would leave project values as
  fixed wording. The demonstration uses all three files.
- D8 company values are N8. Until then Renee is not asked to confirm Northgate's details.
- D9 and "all sensitive terms, not just retainage": BR-12 lets Renee make a candidate sensitive only when a
  catalog field exists. In practice that is retainage; the other eight candidates of F9 stay fixed wording
  until custom blanks (Later).
- D13 paste and D20 send are N1 and N2. Must ends at Ready plus download.
- AI inside the product is N7, seventh in order, so the delivered prototype will probably contain no AI
  feature. The brief accepts that if explained (`BRIEF.md:100`), but it also asks where AI helps
  (`BRIEF.md:76`). Moving N7 up is a choice for you.

Overlaps kept on purpose:

- BR-32 (confirm the value) and BR-37a (acknowledge the deviation) are two records about one term.
- BR-42 (confirm the content) and BR-45 (confirm the delivery) are two confirmations.
- BR-36c and BR-40 both mention integrity: BR-40 defines the check, BR-36c gives its severity.

Assumptions:

- A1 Renee can truthfully confirm that the samples carry approved wording.
- A2 Bayside project details reused from Palmetto (F7).
- A3 Bayside subcontract number NB-2026-047-SC-006, typed by the presenter.
- A4 Bayside Effective Date June 22, 2026; the brief's scenario has no calendar date.
- A5 Standard retainage value 10%; Bayside at 5%, so the delivered contract carries an acknowledged deviation (D18).
- A6 Scope name "Concrete"; scope description "Concrete foundations and slab on grade."
- A7 $638,000.00 reads "Six Hundred Thirty-Eight Thousand and 00/100 Dollars".
- A8 Renee confirms that notices to Bayside go to the signer, Luis Ferreira (the brief names no one else).
- A9 "a Florida corporation" is fixed wording.
- A10 The simulated recipient uses a reserved example address; the message is a fixed default text Renee can
  edit, not written by AI.
- A11 "Who" in records is a fixed demonstration user, because there is no login.
- A12 The six hours are counted as elapsed time across all phases (see time budget).

Open questions:

- OQ1 Bayside's real retainage. OQ2 Who owns subcontract numbering. OQ3 Whether the platform already holds
  project and company records. OQ4 How counsel approval should work. OQ5 Whether appearance (fonts, bold,
  layout) belongs to integrity, and how strict "unrelated properties unchanged" can be: phase 2.
- OQ6 How an empty signature date is presented: phase 3. OQ7 Whether the last-modified property should show
  when the contract was generated. OQ8 Folders with several families of contract.

Answered in phase 2 (`docs/adr/0003-word-processing-and-integrity.md`):

- OQ5: integrity has four levels, stated separately. Wording, structure and formatting markup outside the
  approved blanks are enforced on the generated file. Rendered appearance (pagination, line breaks, fonts)
  is never claimed; a longer value that moves a line or page break is not an integrity failure. In P0 the
  only property the platform changes is the title.
- OQ7: no. The last-modified property is left as it is in P0.
- Refinement of BR-30 for P0: the scope description is one paragraph; pasted line breaks are reported as an
  invalid value (BR-36d) instead of being altered. Multi-paragraph scope text is a P1 candidate.

## Success criteria

The ten-minute measurement starts when Renee selects her first Word file and ends when the contract first
becomes Ready (BR-42). It excludes installing or starting the prototype, the simulated send and reading the
downloaded file. Both moments are recorded by the prototype.

| ID | Criterion | Target | How it is measured |
|---|---|---|---|
| SC1 | Time from first import to first Ready contract | 10 minutes or less, three supplied files, Bayside deal | Recorded start and end; one timed run in QA, labelled "rehearsed" unless done by a first-time user |
| SC2 | Correct values | 100% of blank occurrences in the Bayside file equal the expected value and form | Automated comparison with an expected list from `BRIEF.md:26` and A2 to A8 |
| SC3 | Unauthorised wording changes | 0 | Integrity check on the generated file, for each of the three baselines |
| SC4 | Unintended old deal values, properties and file name included | 0 | Search of every part of the generated file for the baseline's old deal values |
| SC5 | Word file generated and reopened | Produced, read back by the prototype, and opened without a repair prompt | Automated read-back; one manual open in QA, naming the application used |
| SC6 | Sensitive terms explicitly confirmed | 100%; Ready refused otherwise | Automated test of the refusal; confirmation present in the snapshot |
| SC7 | Deviations visible | Every deviation is an acknowledged WARNING in the summary | Bayside 5% against 10% appears in the summary |
| SC8 | No deal-specific behaviour | Journey passes with each file as baseline and with a second deal | Automated runs |

Until a check has been run, each line is a target, not a result. Product measures that a prototype cannot
show (share of new customers sending a first contract in week one, onboarding calls avoided) go in the final
`PRODUCT.md` as what we would measure.

## Findings from the challenge material (verified unless tagged)

- F1 The three contracts are one document filled three times (49 paragraphs each); wording identical word for word.
- F2 Retainage (Article 4.1): 10% Gulfstream, 10% Summit Ridge, 5% Palmetto (`BRIEF.md:40`).
- F3 Values with no catalog field: Effective Date, retainage percentage, notice recipient (Article 7.1).
- F4 Catalog fields absent from the contracts: GC license, subcontractor DBA, subcontractor tax ID, scope due date.
- F5 One value appears in several forms: names in mixed case and capitals; dates long and numeric; amount
  in figures and words. In every sample the notice recipient and the signer are the same person.
- F6 `BRIEF.md:26` omits for Bayside: project number, location, owner, subcontract number, effective date,
  retainage, notice recipient, a full scope description.
- F7 Palmetto is on Bayside's project: NB-2026-047; 8800 Lakewood Ranch Road, Sarasota, FL 34240; owner
  Coastal County School Board.
- F8 Subcontract numbers look like `<project number>-SC-<sequence>` (observed, 3 samples).
- F9 Fixed rules would find about nine candidate deal terms in Articles 3 to 6; only retainage varies.
- F10 All three samples pre-fill both signature dates with the Effective Date.
- F11 Document properties. Evidence: per-part SHA-256 comparison and string search over every part of the
  three files.
  - Only four parts differ between files: `word/document.xml`, `word/header1.xml`, `word/footer1.xml`,
    `docProps/core.xml`. The other 15 parts are byte-identical, including `docProps/app.xml` and
    `docProps/thumbnail.jpeg` (so the thumbnail cannot depict a specific deal: inferred).
  - `docProps/core.xml` holds one deal-specific value: `dc:title` = `Subcontract NB-2026-031-SC-022`
    (Gulfstream), `Subcontract NB-2026-047-SC-005` (Palmetto), `Subcontract NB-2026-031-SC-014` (Summit Ridge).
  - Other core properties are the same in all three and not deal-specific: creator `Northgate Builders`,
    description `generated by python-docx`, created and modified `2013-12-23T23:15:00Z`, revision 1.
  - `docProps/app.xml` has no deal value (application name, stale counters: Pages 1, Words 0).
  - No custom properties, comments, footnotes, bookmarks, content controls or document variables.
  - The file names carry the subcontractor's name (`subcontract-palmetto-drywall.docx`).
- F12 The footer stores a cached "Page 1 of 1" (observed; relevance is for phase 2).
- F13 With all three files, every per-deal value differs in at least one file; Northgate's own details are
  identical in all three. Gulfstream and Summit Ridge share a project, so with only those two files the
  project values would not differ.

## Time budget (six hours for the whole challenge)

Observed: the first plan file of phase 1 was written at 07:21 and this document at 09:23 local time on
2026-12-10, so phase 1 used at least two hours of elapsed time, a third of the box (the session started
before 07:21; the exact start was not recorded). The budget assumes elapsed time (A12). If active time is
counted differently, the remaining phases keep the same proportions.

| Phase | Budget | Content |
|---|---|---|
| 1 Discovery | 135 min (closing now) | This plan, `discovery.md`, two commits |
| 2 Architecture and technology | 40 min (was 25) | Spike 15, decision proposal 10, ADRs and overview 15 |
| 3 Design and screens | 25 min (used about 55) | Four wireframes (content and rules), three frames in the new visual direction, `docs/design/screens.md` |
| 4 Plan and implementation | 87 min (was 99, 110, earlier 125) | 9 plan (was 10), 78 Must built and validated (was 90; same Must scope, ADR 0001 sacrifice list applied), 0 Next (was 10, earlier 25) |
| 5 Review, QA, delivery | 45 min (was 50) | 10 review, 15 QA with the timed run and the manual open, 10 final `PRODUCT.md` and README, 10 AI history export and Bayside file, 0 margin (was 5) |
| **Total** | **about 362 min (box 360)** | Declared overrun of about 2 minutes, to be stated in `PRODUCT.md` with the reason; phases 1 and 2 counted at budget |

Cut-off in phase 4: no Next item starts before every Must acceptance criterion passes. No new Next item
starts after minute 105 of phase 4, or once five hours have elapsed in total, whichever comes first. A Next
item unfinished at minute 110 is left out and listed as not delivered. Phase 5 time is never borrowed.

Change made in phase 2 (user decision): 15 minutes moved from the Next allowance of phase 4 to phase 2, for
a spike on the Word files before the architecture decisions. The technical backlog in
`docs/architecture/overview.md` (T1 to T4) comes after the Must scope and follows the same cut-off rule;
phase 4 decides how it interleaves with N1 to N10.

Change made in phase 3 (user decision): phase 3 ran from about 10:02 (last phase 2 commit at 10:01) to about
10:38 local time, roughly 36 minutes against 25. The user capped the phase at 35 minutes and cut its scope
twice to hold it: four Figma frames instead of twelve, then no restyled Figma frame (the visual direction is
specified in `docs/design/screens.md` instead). The user ruled that the overrun is not taken from Must time or
from phase 5, so the 11 minutes come from phase 4: the whole Next allowance (10 minutes) and 1 minute of planning
time. With this, no Next item fits in the planned budget; N1 to N3 start only if Must finishes early, under the
same cut-off rule. Phase 4 also builds the merged Review screen first and gets a screenshot approved before the
other screens (`docs/design/screens.md`, section 4).

Second change in phase 3 (user decisions, 10:38 to about 10:57): after review the user asked for the merged
Review screen and then two more screens (Review the blanks, Fill in the deal) drawn in Figma in the visual
direction taken from contractsconnected.com. About 19 more minutes, funded in this order, as decided by the
user: (1) the sacrifice list already agreed in ADR 0001 is applied now instead of under pressure: no OpenAPI,
no shadcn-vue, and the Playwright happy path replaced by the HTTP-level happy path; the setup time this frees
is estimated at 12 minutes (inferred: about 8 for Playwright, about 4 for shadcn-vue, none for OpenAPI, which
was only "if nearly free"); no Must rule or feature is cut; (2) the 5-minute phase 5 margin; (3) the remaining
about 2 minutes are a declared overrun of the six-hour box (the brief says "about 6 hours"), to be stated in
`PRODUCT.md`. QA and the phase 5 code review are not touched. The earlier acceptance of about 6 minutes from
Must time is superseded by this funding.

## Constraints for later phases

Business capabilities later phases must respect:

- Must is completed and validated before any Next item; Next items follow the order N1 to N10.
- Phase 2 looks for inexpensive ways to leave room for Next items, and adds nothing for Later items. The
  places where Next items attach are: more sources of candidates and proposals feeding the same confirmation
  step (N1, N5, N7); more checks under the same three severities (N4); more contract states after Ready
  (N2); more than one standard and snapshot kept over time (N9, N10); another output of the same summary (N3).
- Stated by the user, to be decided in phase 2: blocking checks enforced on the server side regardless of
  the screen; validation deterministic, extensible and testable on its own; the complete flow works without
  an LLM API key.
- From the brief: one documented command to run locally; works with the files in `challenge/docs/`; SuperDoc
  used or its absence explained; `ai-history/` and the Bayside `.docx` are required deliverables.

## Decision log

D1 to D22 were taken question by question during the walk-through. D23 to D26 come from the user's
refinement of the first draft, whose sections are cited in the rules as R2 (document metadata and
integrity) and R3 (rule consistency). The working plan with the same content is in `docs/plans/`.

D1 Renee alone. D2 one file enough (N6). D3 sensitive terms: suggestion, explicit standard value, confirm on
every contract, highlight deviations. D4 wording verbatim, baseline confirmed by Renee, integrity blocks,
auditable summary, no approval workflow. D5 Renee picks the baseline. D6 rules-first detection, AI optional.
D7 two catalog fields (amended by D23). D8 company values set once (N8). D9 candidates fixed unless switched.
D10 one approval, exceptions first. D11 enter once; amount in words computed. D12 standard locked with a
record. D13 paste then confirm (N1). D14 project reuse offered. D15 number typed and checked. D16 scope
verbatim. D17 Effective Date set by Renee. D18 Bayside at 5%. D19 three severities; duplicates are errors;
acknowledgements stored and invalidated. D20 simulated send rules (N2). D21 signature dates always blank.
D22 editable while Ready, locked once sent. D23 signer and notice recipient are separate roles; catalog gains
four fields. D24 every rule carries P0, P1 or P2; Must first, Next in order. D25 the detailed document is
`docs/product/discovery.md`; root `PRODUCT.md` is the final deliverable. D26 document properties and file
name are inside the integrity and leftover checks.
