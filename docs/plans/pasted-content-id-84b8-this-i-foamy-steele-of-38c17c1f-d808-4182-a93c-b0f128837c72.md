# Phase 3 plan: P0 screens, wireframes in Figma, docs/design/screens.md

## Context

Phase 3 of 5. Business rules (`docs/product/discovery.md`) and architecture (`docs/architecture/overview.md`,
`docs/adr/0001` to `0005`) are closed. This phase agrees the P0 screens before phase 4 writes code:
screen list (this plan, step 1) → Figma wireframes → feedback loop → `docs/design/screens.md` + commit.
No product code. Started about 10:02 (commit `27ee8e5` at 10:01; the exact message time was not recorded). Budget 25 min.

Inputs that shape the design (verified by reading):
- SuperDoc in the product shows a document **read-only in viewing mode** with blanks highlighted **in body
  and tables** (spike E7, observed). Highlighting in the **header was not painted**, so header, footer and
  document-title occurrences are **listed beside the viewer**, not highlighted in it (ADR 0003, FINDINGS E7).
  Pagination differs by application (2 pages in SuperDoc, 3 in LibreOffice), so no screen shows a page count or
  claims anything about layout.
- Integrity has four levels, always stated separately: wording, structure, formatting markup (enforced) and
  page appearance (never claimed) (ADR 0003). Legal wording is Renee's recorded statement, never a platform
  approval (BR-22, BR-25).
- shadcn-vue is "only if it saves time" and first to be sacrificed (ADR 0001); the overview does not list it.
  So the wireframe components are **plain Tailwind primitives named like the shadcn-vue ones** (Button, Card,
  Badge, Alert, Input, Textarea, RadioGroup, Checkbox, Dialog, Table) so phase 4 can build them either way.
- On screen, words come from the discovery vocabulary: standard, blank, sensitive term ("confirm on every
  contract"), standard value, fixed wording, document properties, generate, download, Draft, Ready. Blanks
  carry the catalog's plain labels ("Subcontractor Name"), never codes.

## Step 1: proposed P0 screen list (for your ok)

One line each: purpose · rules · main action. States listed under each screen. "Panel" means it opens inside
the screen above it, not on a new page.

**Creating the standard (once)**

1. **Home** · entry point; shows the standard and the contracts made from it · BR-26, BR-49 · *Create your
   standard* (no standard) / *Start a new contract* (standard approved).
   States: empty (no standard yet, one sentence on what will happen); standard approved with the contracts
   list, each with a Draft or Ready badge that never looks like the other.
2. **Bring in your Word contracts** · add two or more past subcontracts and pick the one to use as the
   baseline; say plainly what comparison cannot see · BR-05a, BR-06, BR-07 · *Find the blanks*.
   States: empty drop zone; reading files (loading per file); only one file (action disabled, "add at least
   one more contract to compare"); file error (not a Word file, too large, cannot be read); ready, with the
   baseline chosen by radio and the note "the other files are only used for comparison; their wording is never
   used".
3. **Review the blanks** · the baseline in the SuperDoc viewer with each blank highlighted in place; side
   panel with "Needs your decision" first, then "Clear matches"; header, footer and document title occurrences
   listed beside the viewer; differences that match no known blank shown with their files and kept as fixed
   wording unless mapped; signature dates shown as "left empty for signing"; detection limit stated · BR-07,
   08, 10, 11a, 13, 15, 17, 19, 21 · *Approve the N clear matches* (enabled once every item needing a decision
   is resolved).
   States: loading (comparing files); open decisions; all resolved; a value the file stores in pieces that
   cannot be safely replaced (shown as a problem to fix in Word or by choosing another baseline, never guessed).
4. **Panel: decide one blank** (inside 3) · for one item needing a decision: every place it appears and its
   form (capitals, long date, numeric date), the value in each file with the file name, the proposed plain
   label · BR-04, 10, 13, 17, 19 · *Keep as blank* (with label), *Use a different label*, *Turn into fixed
   wording*, *Confirm on every contract* (makes it a sensitive term). No "new kind of blank" option.
5. **Panel: set the standard value** (inside 3, for a sensitive term, Retainage) · historical values with
   their file (10% Gulfstream, 10% Summit Ridge, 5% Palmetto); "most common in your files: 10%, 2 of 3; a
   suggestion, not an approval"; nothing pre-selected; computed wording preview "ten percent (10%)" · BR-14,
   BR-20 · *Set as standard value*.
6. **Approve your standard** · the approval record before it is locked: baseline file and fingerprint,
   comparison files, blanks, sensitive terms with standard values, detection limits, "signature dates are
   left empty", then the wording statement checkbox, with the line "Contracts Connected does not approve legal
   wording" · BR-21, 22, 23, 24a, 25, AC-M2 · *Approve and lock the standard*.
   States: blocked (lists what is missing: unclassified term, statement not confirmed); ready to approve;
   approved (locked record, read-only, *Start a new contract*).

**Making a contract (every deal)**

7. **Fill in the deal** · only the blanks the standard uses, grouped (Subcontractor, Project, Scope and
   amount, Dates, Notices); project proposal "found in subcontract-palmetto-drywall.docx: number, address,
   owner" with *Use these* / *Enter my own*; subcontract number required with the numbers seen in her files
   shown as examples; *Today* button for the Effective Date, never pre-filled; scope description shown in its
   clause as typed; amount in words computed and read-only; signer and notice recipient separate, with an
   explicit *Notices go to the signer* checkbox; signature dates listed as "left empty for signing" · BR-16,
   20, 21, 26, 27a, 28 to 31, 33, 36d (inline feedback, enforced on the server), 51 · *Check and generate*.
   States: new draft (empty); project proposal shown; inline invalid values (completion before start, amount
   not above zero, line break in scope); "back to Draft" banner after a Ready contract was changed (see 12).
8. **Confirm the sensitive term** (card inside 7) · Retainage: the standard value 10% shown beside the
   choice; *Use the standard value (10%)* / *Use a different value*, nothing pre-selected · BR-32, BR-37a.
   States: unconfirmed; confirmed at standard; **deviates from the standard** (5% against 10%: "this differs
   from your standard; you will be asked to acknowledge it").
9. **Check results** · run all checks on the generated Word file and group the findings: *Must fix* (ERROR,
   no override, each with *Go to the blank*), *Acknowledge* (WARNING, a checkbox each), *For your
   information* (INFO) · BR-35, 36a to 36f, 37a, 37b, 39, 40, 42 · *Review the summary* (enabled only when no
   ERROR remains and every WARNING is acknowledged).
   States: loading in three visible steps (generating the Word file, reading it back, running checks);
   errors present (Ready unreachable); generation or file check failed (ERROR, nothing to download);
   warnings to acknowledge; all clear.
10. **Summary of changes** · the generated file in the SuperDoc viewer with placed values highlighted (body
    and tables; header, footer and title listed beside); every value with where it went and its origin
    (typed, reused from a named file, computed); sensitive terms, standard value against contract value;
    acknowledged warnings; the file name; "AI proposed nothing"; two **separate** cards: *File check
    (automatic)* with wording / structure / formatting markup / "page appearance: not checked, it can differ
    between applications", and *Legal wording (your statement)* with who and when · BR-25, 41, 42, 52, 53,
    AC-M12 · final confirmation checkbox then *Mark as Ready*.
11. **Ready** · Ready badge; *Download the Word file* with the file name; when it became Ready; the standard
    it was made from; the same two separate statements · BR-24a, 25, 44, 49 · *Download*, secondary *Change
    a value*.
12. **Dialog: change a Ready contract** · "Changing a value returns this contract to Draft. The current file
    stops being the contract, acknowledgements tied to the value are cleared and every check runs again." ·
    BR-39, BR-43a, AC-M9 · *Change and return to Draft* / *Keep it Ready*. Leads to 7 with the banner.

**Across screens**

- App frame: product name, a journey stepper (Bring in files · Review blanks · Approve standard | Fill in
  the deal · Check · Summary · Ready) and the contract state badge.
- Unexpected error: a plain banner ("Something went wrong on our side; nothing you entered was lost") with a
  reference code (the correlation id) and *Try again*. No stack traces, no codes in the message.

Not on any P0 screen (P1): paste deal notes (N1), simulated send (N2), downloadable summary (N3), number
pattern warning and INFO findings (N4), marking missed text (N5), company values (N8), snapshot history (N10).

### Points I am raising (no rule change asked; tell me if you disagree)

- **INFO has no producer in P0.** BR-35 defines it, but every INFO finding is BR-38, which is P1 (N4). I will
  draw the INFO style in the component set and one frame showing it, labelled "first used by N4", instead of
  inventing a P0 INFO finding.
- **Severity words on screen.** ERROR, WARNING and INFO are our words; on screen I propose *Must fix*,
  *Acknowledge* and *For your information*, with colour and icon. BR-02 points that way.
- **OQ6 (empty signature dates)** is answered by design, not by rule: the dates are never a field; screens 3,
  7 and 10 say "left empty for signing".
- **No live document preview while typing.** SuperDoc is proven only for viewing a file, so the viewer
  appears on 3 (baseline) and 10 (generated file). Screen 7 shows the clause text with the value in place,
  rendered by us. A live preview would require generating on each change; not P0.

### Time

25 minutes cannot cover 12 screens plus states in Figma. Estimate (inferred): 40 to 50 min for the
wireframes, about 10 min for screens.md. To keep it there: one component page first, then screens built
from those components, separate frames only where the layout changes (2 file error, 3 loading, 6 blocked,
8 deviation, 9 three states, 12 dialog); other states as notes beside the frame. The overrun is recorded in the
discovery time budget at step 4. Taking it from the phase 4 Next allowance (10 min) is your call; Must time
and phase 5 are not touched without your decision.

## User decisions (10:0x, on the screen list)

- Screen list approved, with the four points (severity words; INFO labelled "first used by N4"; OQ6 answered
  by design; no live preview) and committing PNGs under `docs/design/wireframes/`.
- Figma file goes in the team folder, not drafts: `planKey` `team::1698982117389306742`, `projectId`
  `708509353`. `create_new_file` accepts `projectId` (verified in its schema). If the call fails on the project,
  stop and ask the user to create the empty file there.
- Time cap: about 35 min for the whole phase. Low fidelity; separate frames only where the layout changes;
  other states as notes. If it is heading past the cap, stop and propose cuts instead of continuing. Record
  the actual time and where it came from in `discovery.md`.

## Step 2: wireframes in Figma (after your ok)

- Load the Figma skill (`get_figma_skill`), `create_new_file` (Figma Design, title "Contracts Connected — P0
  screens (wireframes)", planKey and projectId above), `create_session`, then `use_figma`.
  This sends fictional sample data from `challenge/` to Figma, which you asked for.
- Pages: **Components** (Tailwind tokens: neutral greys, `red-600` must fix, `amber-500` acknowledge,
  `sky-600` information, `emerald-600` passed; Inter 14/16; 4 px spacing; one radius), **P0 screens**
  (1440×900 frames, numbered as above), with rule IDs in grey notes **outside** the frames so no rule ID or
  code appears on screen.
- Components: AppFrame/Stepper, Button (primary, secondary, disabled), Badge (Draft, Ready), Input / Textarea /
  Field with help and error, RadioGroup, Checkbox, FileRow (reading, ok, error), DocumentViewer placeholder
  with highlighted blanks and an "Also in header, footer, title" list, BlankItem, ProposalBox (with source
  file), SensitiveTermCard, FindingItem × 3 severities, StatementCard (file check) and StatementCard (legal),
  Alert/Banner, Dialog.
- Document text in the viewer comes from the Palmetto sample (read only, extracted locally) and the Bayside
  values from `BRIEF.md:26` plus A2 to A8.

## Step 3: share and iterate

- Figma link plus one PNG per frame (export via the Figma tools into the scratchpad, sent with
  `SendUserFile`). Wait for feedback; changes are made in the same file.

## Step 4: after your approval

- Write `docs/design/screens.md`: Figma link; one section per screen with purpose, rules served, states,
  components, data shown, actions, and what is P1; the four points above recorded as design decisions.
- Proposed: commit the PNGs under `docs/design/wireframes/` too, since `PRODUCT.md` asks for screenshots
  (I'll ask before adding them).
- Update the time budget in `docs/product/discovery.md` with the actual phase 3 time and where it came from.
- Commit after you ask: `docs(design): add P0 screens and wireframes`. No push.

## Verification

- Every P0 rule with a screen-visible effect appears in at least one screen section (cross-check the Must
  list in discovery against screens.md).
- No field code, ERROR/WARNING/INFO, "merge field" or "template" on any frame (search the Figma text layers
  with `get_metadata` / `use_figma`).
- Integrity and legal statements are separate cards on 6, 10 and 11.
- The viewer frames show highlights only in body and tables; header/footer/title are listed beside.
- `git status` shows only `docs/design/**` and `docs/product/discovery.md` changed before the commit.

## Outcome (10:38)

- Scope cut twice by the user to hold the 35-minute cap: four Figma frames (3, 7, 9, 10) instead of all
  screens; then, after review, no restyled Figma frame. The visual direction (from contractsconnected.com), the
  four-step structure and the merged Review screen are specified in `docs/design/screens.md`; phase 4 builds
  Review first and gets a screenshot approved.
- "Standard" kept on screen; Renee will meet "template" elsewhere in the product (recorded in screens.md).
- Time: about 36 minutes; the overrun comes from the phase 4 Next allowance and planning time (discovery.md).
- Extension (10:38 to about 10:57, user decisions): merged Review screen, then Review the blanks and Fill in the
  deal drawn in the new visual direction on a new Figma page; Page 1 renamed "Wireframes (content and rules)".
  Funded by the ADR 0001 sacrifice list (no OpenAPI, no shadcn-vue, HTTP-level happy path), the phase 5 margin
  and a declared overrun of about 2 minutes (discovery.md time budget).
