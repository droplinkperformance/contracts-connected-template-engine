# 0003 Word processing, integrity levels and reopen verification (answers OQ5)

**Status**: Accepted (2026-12-10, decided by the user after the spike)

## Context

- Rules: BR-09, BR-36c, BR-36f, BR-40, BR-42, BR-52, BR-53. OQ5 asked whether appearance belongs to integrity.
- The brief: use SuperDoc for the Word documents or say why not (`challenge/BRIEF.md:65`).
- Spike evidence, `spikes/docx/FINDINGS.md` (`@superdoc/sdk` 2.36.0, `superdoc` 2.39.0, three real files):
  SuperDoc writes correct text in body, header, footer and title and handles values split across runs, but
  re-serialises what it touches (header runs 3 to 4, footer 4 to 12; an unchanged round trip adds
  `w14:paraId` to every paragraph). A direct edit of text nodes leaves all other markup byte-identical and
  gives a reproducible package, but does not replace a value split across runs. A leftover search over raw
  XML misses such a value; a search over text joined across runs finds it.

## Options considered

1. **SuperDoc SDK writes the file on the server.** Pros: split runs handled; the brief's library. Cons:
   formatting can only be compared semantically (weaker claim, more code); a 165 MB native process in the
   container, untested there.
2. **Direct edit writes; SuperDoc is the in-place viewer and the second reader in tests.** Pros: markup
   outside blanks byte-identical; reproducible package; no native process at run time. Cons: values split
   across runs are unsupported.
3. **Option 2 now, SuperDoc SDK later for split runs.** Same as 2 today; those documents would need the
   semantic comparison.

## Decision

Option 2, with option 3 recorded as the P1 path.

- **Writer**: edits only the text of approved blank occurrences inside `<w:t>` nodes, and `dc:title`.
  `modified` and every other property stay as they are (OQ7: no change in P0).
- **Verifier**: our own code, independent of the writer, run on the bytes of the generated file by the
  generate use case on the server. Same input, same result.
- **Integrity levels**, always stated separately. Textual: enforced, ERROR. Structural (parts, paragraphs,
  runs, tables, fields, relationships): enforced, ERROR. Formatting markup (everything outside the text of
  approved blanks is byte-identical to the standard): enforced, ERROR, and described as "formatting markup
  unchanged". Rendered appearance (pagination, line breaks, fonts): **never claimed**; a longer value that
  moves a line or page break is not a failure.
- **Fingerprints**: a content fingerprint over sorted part names and part bytes identifies the business
  output; the SHA-256 of the stored package is recorded separately and is not the identity.
- **Fail closed**: the leftover check searches text joined across runs in every part, the properties and
  the file name. A value split across runs, inside a field or under tracked changes is reported as an
  unsupported structure when the standard is created.
- **Scope description**: P0 accepts one paragraph; line breaks are an invalid value with a clear message.
- **Reopen**: read back by the verifier at run time (BR-42); opened by the SuperDoc SDK (development
  dependency) in automated tests; LibreOffice headless and one manual open in QA, the application named.
- **SuperDoc in the product**: the browser package in viewing mode shows the document with blanks
  highlighted in place (BR-17). Header, footer and title occurrences are listed beside the document.

## Consequences

Open risks (not verified in the spike): opening in Microsoft Word; highlights inside header and footer (one
attempt did not paint); values inside fields or tracked changes; `@superdoc/vue`; a fixed ZIP timestamp in
Word; the SDK's `stateDir` option (it wrote to `~/.superdoc-cli` by default). Rendering differs by
application (2 pages in SuperDoc, 3 in LibreOffice). SuperDoc is AGPL-3.0: fine for a local prototype
(`BRIEF.md:52`), a constraint for a real deployment. Multi-paragraph scope text and split runs are P1 candidates.
