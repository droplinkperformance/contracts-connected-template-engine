# P0 screens

Phase 3 of 5. Inputs: `docs/product/discovery.md` (rules, vocabulary), `docs/architecture/overview.md` and
`docs/adr/0003-word-processing-and-integrity.md` (what SuperDoc can show). No business rule was changed in this
phase. Phase 4 builds from this document.

Figma file: https://www.figma.com/design/wjitEhzc8FS059vh9Dkx9P

| Figma page | Role | PNGs |
|---|---|---|
| **P0 screens — new visual direction** | **The visual reference** for phase 4 | `docs/design/screens/` |
| Wireframes (content and rules) | Content and rules only, **not the final look** | `docs/design/wireframes/` |

Frames on the visual reference page (all with real sample and Bayside values):

| Frame | PNG |
|---|---|
| Standard · Review the blanks (decision 1 of 2) | `screens/01-standard-review-the-blanks.png` |
| Deal · Fill in the deal (Retainage deviates) | `screens/02-deal-fill-in-the-deal.png` |
| Review (new visual direction), everything closed | `screens/03-review.png` |
| Review · variant: file check expanded | `screens/03a-review-variant-file-check-expanded.png` |
| Review · variant: value on hover | `screens/03b-review-variant-value-on-hover.png` |

**How to read the sources.** The four older wireframes (frames 3, 7, 9, 10) settle *content and rules*: what is
asked, what is shown, severities, separate statements, what the viewer can and cannot highlight. They are dense
and neutral and do not show the final look. The new page shows the *look and structure* for the three screens
with the most new layout. Home, Bring in files, Approve the standard and Ready are not drawn (user decision,
time box); phase 4 builds them from section 5 in the same style. Where sources differ, the new page wins on
look and this document wins on behaviour. The new frames are built from shared primitives in one script, not
from published Figma components.

**Phase 4 instruction.** Build the merged **Review** screen (section 4) early, with real data, and show the
user a screenshot for approval before building the other screens in the same style.

## 1. Visual direction

Taken from the public site contractsconnected.com (home and `/templates`) on 2026-12-10, so the prototype feels
like the product Renee is joining. Values below were read from the site's CSS custom properties and computed
styles in a browser (verified). Items marked *described* come from the user's review and were not measured.

### Tokens (Tailwind 4 `@theme`)

| Token | Value | Use |
|---|---|---|
| `ink` | `#0f1f2e` | Text, primary button on light surfaces |
| `mu` / `mu2` | `#0f1f2e99` / `#0f1f2e6b` | Secondary text / hints |
| `line` / `line2` | `#0f1f2e1a` / `#0f1f2e29` | Borders, dividers |
| `ground` / `ground2` | `#f5f7f9` / `#eef2f5` | App background / document surround, card fill |
| `white` | `#fff` | Document page, panels |
| `blue` | `#0996d3` | Primary action (the site's CTA), links, focus |
| `deep` | `#0773a2` | Primary action hover |
| `pale` | `#e6f4fa` | Highlight behind a placed value / blank |
| `navy` / `navy2` | `#122448` / `#183060` | Top bar if a dark header is used |
| `green` | `#249e6b` | Passed, Ready |
| `amber` | `#bd7b0a` | Acknowledge (warning), deviation from the standard value |
| `red` | `#d9686e` | Must fix |
| `ease` / `spring` | `cubic-bezier(.2,.7,.2,1)` / `cubic-bezier(.22,1,.36,1)` | Transitions, 150 to 250 ms |

Contrast is not verified: `red` and `amber` on white may be below WCAG AA for small text. Phase 4 checks them and
uses a darker shade for text, keeping the site colour for dots, borders and fills.

### Type and shape

- Headings and body: **Montserrat** (site body 14 px / 500; h1 58 px / 800, tracking −1.74 px). In the app,
  headings 24 to 32 px / 700, body 14 px / 500.
- UI controls: **Geist** (site uses it for small UI text, 12.5 px / 500).
- Labels: **IBM Plex Mono**, uppercase, 11 px, letter-spacing about 0.06 em, `mu` colour; chips 13 px.
- Radius: 6 px buttons and inputs, 9 to 12 px cards and the document page; chips square or full pill
  (*described*).
- The three families are believed to be under the SIL Open Font License (inferred, not checked). Self-hosting
  them is a dependency addition; phase 4 asks before adding it, and falls back to the system stack otherwise.

### Patterns (*described* by the user from the site)

- The document as hero: a large white page centred on `ground2`.
- A four-step stepper.
- Mono uppercase labels above values and sections.
- Status dots (8 px circle) and chips for state.

### Principles

1. **One decision at a time.** Items needing a decision are shown as one card, "1 of 2", with next/previous.
2. **The document is the hero.** Large page in the centre with highlighted values; a narrow side panel
   (about 360 px) with only the current action. Hovering or focusing a highlighted value shows its blank, its
   origin and where else it appears, instead of a "values placed" list.
3. **Fewer steps.** Four steps: Standard · Deal · Review · Ready. Check results and Summary are one Review screen.
4. **Status over prose.** File check and legal wording stay separate (BR-25) as two compact chips that expand.
5. **Short copy.** Explanations sit behind an info icon; only text that changes a decision stays visible.
6. **Sticky action bar** at the bottom: what is still open on the left ("Still empty (1)"), the main action on
   the right. Skeleton loading for the document and panels; transitions 150 to 250 ms with `ease`.

### Components (plain Vue + Tailwind; shadcn-vue dropped, ADR 0001)

AppShell (top bar, Stepper), DocumentPage (SuperDoc viewing mode + highlight layer), ValuePopover, SidePanel,
DecisionCard ("n of m"), CollapsedMatches (one line + Approve all + expand), Field (label in mono, input, hint,
inline error), ProposalChip (source file named), SensitiveTermCard, FindingRow (dot + one line + action),
StatusChip (file check, legal wording; expandable), StateBadge (Draft, Ready), ActionBar (sticky), InfoTip,
Dialog, Skeleton, Toast/Banner for unexpected errors.

## 2. Vocabulary

On screen: standard, blank, sensitive term ("confirm on every contract"), standard value, fixed wording,
document properties, generate, download, Draft, Ready. Severity words: **Must fix**, **Acknowledge**,
**For your information** (ERROR, WARNING, INFO internally). No field codes; blanks carry catalog labels.

Decision: the word **standard** stays on screen (BR-02), although the site says "template". Reason: Renee
knows "template" as the last contract she copies; "standard" says the wording is locked and approved, which is
what Marcus and Priya need. Known cost, to be stated in `PRODUCT.md`: Renee will meet both words, "template"
in the wider product and "standard" here.

## 3. Steps and screen map

| Step | Screens | Replaces (Figma / phase 3 list) |
|---|---|---|
| — | Home | 1 |
| **Standard** | Bring in files → Review the blanks → Approve the standard (three views in one step) | 2, 3, 4, 5, 6 |
| **Deal** | Fill in the deal | 7, 8 |
| **Review** | Review (checks + summary + final confirmation) | 9, 10 |
| **Ready** | Ready; dialog "change a Ready contract" | 11, 12 |

The stepper shows the four steps; the Standard step is shown as done once a standard is approved, so a second
contract starts at Deal.

## 4. Review (merged Check results + Summary) — build first

**Purpose.** Show the generated contract and everything that stands between it and Ready, in one place.
**Rules.** BR-25, 35, 36a to 36f, 37a, 37b, 39, 40, 41, 42, 52, 53; AC-M7, M8, M12.

**Layout, top to bottom.**
1. **Status bar** (sticky under the stepper): state badge (Draft); a dot and count per severity
   ("2 must fix · 1 to acknowledge"), or "Nothing to fix" in green; the two **StatusChips**, side by side but
   separate: *File check* (green dot "Passed" / red dot "Failed") and *Legal wording* (neutral dot "Your
   statement, Dec 10"). Each chip expands to its detail:
   - File check: Wording outside the blanks unchanged · Structure unchanged · Formatting kept from your standard
     · No old values from your files (every part, document properties, file name) · Page appearance not
     checked (it can differ between applications).
   - Legal wording: who and when confirmed that the baseline holds wording previously approved for Northgate;
     "Contracts Connected does not approve legal wording."
2. **Problems** (only if any): one compact list, Must fix first, then Acknowledge, then For your information.
   Each row: dot, one line, action. Must fix → *Go to the blank* (returns to Deal with the field focused), no
   override. Acknowledge → a checkbox on the row. INFO rows do not occur in P0 (first used by N4).
3. **Document**: the generated file in the SuperDoc viewer (viewing mode), placed values highlighted in body and
   tables. Hover or focus a value → ValuePopover: blank label, value, origin (typed / reused from `<file>` /
   worked out from the amount / same as the signer, confirmed by you), other places it appears. Header, footer
   and document title, which the viewer cannot highlight (spike E7), are behind one collapsed line above the
   page, "Also in 3 places", which expands to list them with the same popovers. Highlights are a light
   background (`pale`, #e6f4fa) without underline; the deviating Retainage keeps amber. The status bar is shown
   with everything closed; the expanded file check and the value popover are separate variants.
4. **Side panel** (narrow): only what needs Renee here: the sensitive terms ("Retainage · standard 10% · this
   contract 5% · acknowledged"), the file name, and "AI proposed nothing" behind an info icon.
5. **Action bar** (sticky): only the final confirmation checkbox "I have reviewed this contract", *Back to
   Deal* and **Mark as Ready**; the status is not repeated here (it lives in the status bar). The checkbox
   **starts unchecked** every time the Review screen opens, and Mark as Ready is enabled **only after it is
   ticked**, and only when no Must fix remains and every Acknowledge is ticked for the current values. The
   server enforces BR-42 regardless.

**States.**
- Loading: skeleton page and three steps in the status bar (Generating the Word file · Reading it back ·
  Running checks).
- Problems present: Mark as Ready disabled; the action bar says what is left.
- File check failed: red File check chip expanded by default; no document download; the only action is *Try
  again*; cannot be overridden.
- All clear: problems list absent; "Nothing to fix" in the status bar.
- Unexpected error: banner "Something went wrong on our side; nothing you entered was lost", reference code
  (correlation id), *Try again*.

**Data.** Contract values with origin, findings with severity and target blank, acknowledgements, integrity
result per level, wording statement (who, when, baseline file), file name, document title, AI flag.

**P1.** Downloadable summary (N3); INFO findings (N4); simulated send (N2).

## 5. Other screens, in the same style

### Home
- Purpose: entry point. Rules: BR-26, BR-49.
- Empty: one sentence and *Create your standard*. With a standard: the standard (mono label, approved date) and
  the contracts list, each with a state badge (Draft grey dot, Ready green dot; never the same look).
- Actions: *Create your standard* / *Start a new contract* / open a contract.
- P1: snapshot history (N10), corrected standard (N9).

### Standard step: Bring in files
- Purpose: add two or more past subcontracts, pick the baseline. Rules: BR-05a, BR-06, BR-07.
- Layout: a drop zone in the centre; file rows (name, dot: reading / ready / error); a radio "use as baseline"
  per row. Info icon: "Other files are only compared; their wording is never used" and the detection limit.
- States: empty; reading (skeleton row); one file only (action bar "Add at least one more contract to
  compare", main action disabled); file error (not a Word file, too large, cannot be read) on the row.
- Action bar: *Find the blanks*.
- P1: one file is enough (N6).

### Standard step: Review the blanks
- Purpose: decide every blank. Rules: BR-07, 08, 10, 11a, 13, 14, 15, 17, 19, 20, 21.
- Layout: the baseline as the hero page, blanks highlighted (body, tables); header, footer, title strip above
  it. Side panel shows **one DecisionCard at a time, "1 of 2"**: the term, its places and forms, the value in
  each file with the file name, the proposed label; choices *A blank* / *A blank I confirm on every contract*
  / *Fixed wording*; *Use a different label*. Choosing "confirm on every contract" opens the standard value in
  the same card: values by file, "most common: 10% (2 of 3), a suggestion only", an empty input, the computed
  wording ("ten percent (10%)"), *Set as standard value*. Unmatched differences appear as DecisionCards too,
  defaulting to fixed wording.
- Clear matches: **one collapsed line** "n clear matches · Approve all · Show", enabled once every decision is
  made; expanding lists them with *Change* per row (hover highlights the value in the page).
- States: loading (skeleton page, "Comparing your 3 files"); decisions open; all decided; a value stored in
  pieces that cannot be safely replaced (a Must fix card: fix it in Word or choose another baseline).
- P1: candidates in unchanged wording and marking missed text (N5); company values (N8).

### Standard step: Approve the standard
- Purpose: lock the standard with its record. Rules: BR-21, 22, 23, 24a, 25; AC-M2.
- Layout: the record as a short list with mono labels (baseline and fingerprint, comparison files, n blanks,
  sensitive terms with standard values, detection limits, "signature dates are left empty"), each expandable.
  The wording statement as a checkbox, with "Contracts Connected does not approve legal wording" visible (it
  changes the decision).
- States: blocked (action bar lists what is missing); ready; approved (read-only record, *Start a new contract*).
- Action bar: *Approve and lock the standard*.
- P1: counsel approval is P2.

### Deal step: Fill in the deal
- Purpose: enter this deal's values. Rules: BR-16, 20, 21, 26, 27a, 28 to 33, 36d, 37a, 51.
- Layout: the standard's page as the hero with empty blanks highlighted; the side panel shows the fields for
  the section in focus (Subcontractor, Project, Scope and amount, Confirm on every contract, Dates, Notices),
  one section at a time, with a mini index. Clicking a blank in the page focuses its field. The scope
  description shows in place in its clause as typed (our rendering of the clause; no live regeneration).
- Details: project proposal as a ProposalChip naming the file, *Use these* / *Enter my own*; subcontract number
  with the numbers seen in her files behind an info icon; amount in words read-only; *Today* for Effective Date,
  never pre-filled; Retainage card with nothing selected and the standard value beside the choice, amber when
  it deviates ("You will be asked to acknowledge this"); *Notices go to the signer* checkbox; signature dates
  shown as "left empty for signing".
- States: new draft; proposal shown; inline invalid values (completion before start, amount not above zero,
  line break in scope description); banner "Back to Draft" after a Ready contract was changed.
- Action bar: "Still empty (n)" (click jumps to the next empty blank) and *Check and generate*.
- P1: paste deal notes (N1), AI proposals (N7), company values shown read-only (N8).

### Ready
- Purpose: the contract is ready to send. Rules: BR-24a, 25, 44, 49.
- Layout: the final page as the hero; status bar with the green Ready badge, the two StatusChips, when it
  became Ready, and the standard it came from. Action bar: *Download the Word file* (file name shown) and
  secondary *Change a value*.
- P1: simulated send (N2), downloadable summary (N3).

### Dialog: change a Ready contract
- Rules: BR-39, BR-43a; AC-M9. Text: "Changing a value returns this contract to Draft. The current file stops
  being the contract and checks run again." Actions: *Change and return to Draft* / *Keep it Ready*.

## 6. Design decisions taken in this phase

| Decision | Why |
|---|---|
| Severity words Must fix / Acknowledge / For your information | BR-02; ERROR/WARNING/INFO stay internal |
| INFO has no P0 producer; its style is built, first used by N4 | BR-38 is P1 |
| Signature dates are never a field; shown as "left empty for signing" (answers OQ6) | BR-21 |
| No live document preview while typing; the viewer shows the baseline, the standard and the generated file | SuperDoc is proven for viewing a file, not for live edits (spike E7) |
| Header, footer and title occurrences are listed beside the page, not highlighted in it | Header highlight did not paint in the spike (E7) |
| File check wording "Formatting kept from your standard", with "Page appearance not checked" beside it | "Unchanged" could read as "looks the same", never claimed (ADR 0003) |
| File check and legal wording are two separate chips everywhere they appear | BR-25 |
| Four steps; Check results and Summary merged into Review | Fewer screens toward the 10-minute target (SC1) |
| "Standard" kept on screen | Section 2 |

## 7. Risks and open points

- Home, Bring in files, Approve the standard and Ready exist only as specification in the new style; the risk
  is covered by building Review first and getting a screenshot approved (section 4).
- Highlights in Figma are drawn as a thick raised underline in the highlight colour, because Figma text has no
  per-range background; in code they are a background (`pale`, amber for a deviation).
- In "Review the blanks", decision 2 of 2 is the name in Article 7.1, which matches both the signer and the
  notice recipient in every sample (F5, BR-51). Mapping "Metal Framing and Drywall" in the title line to Scope
  Name is inferred from the "<scope> Work" pattern in the three files; phase 4 confirms it in detection.
- Colour contrast of `red` and `amber` for text is unverified.
- Hover-only information is not reachable by keyboard or touch; every ValuePopover also opens on focus and click.
- Font self-hosting is a dependency decision for phase 4.
- Figma example values in frame 9 are labelled "example state"; they are not the Bayside deal.
