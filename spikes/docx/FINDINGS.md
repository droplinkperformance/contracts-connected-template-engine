# DOCX spike findings (phase 2)

Throwaway code. Never imported by product code, not part of any product workspace, lint, typecheck, test or CI.

- Date: 2026-12-10, 09:48 to 09:55 local (time box 15 minutes, hard stop not reached).
- Versions tested: `@superdoc/sdk` 2.36.0 (native host `@superdoc/sdk-linux-x64` 2.36.0), `superdoc` 2.39.0
  (browser), `fflate` 0.8.4, `vite` 8.4.2, Node v26.13.0, LibreOffice 24.2.7.2, Linux x64.
- Re-run: `cd spikes/docx && npm ci && sh run.sh` (writes `out/`, which is git-ignored). The log of the run
  reported here is committed as `run-2026-12-10.log`, with absolute paths replaced by `<repo>` and `~`. Browser check: `npm run viewer`, then open `http://127.0.0.1:5199/?file=direct-bayside.docx`.
- Inputs: the three files in `challenge/docs/`, read only. Baseline for the edits: Palmetto. New deal: Bayside
  (`values.mjs`).
- Confidence tags: `verified` = produced by a command in `run.sh`; `observed` = seen once in the browser,
  not scripted; `inferred` = reasoning only.

## Checks applied to every generated file (`verify.mjs`)

C1 parts changed, added, removed (per-part SHA-256). C2 visible text equals the baseline with only the mapped
values replaced, per part, text joined across runs. C3 markup with text removed is byte-identical. C4 field
markup (`fldChar`, `instrText`) unchanged. C5 a value with `&`, `<`, `>`, `"`, `'` is escaped and reads back
identical. C6 values that must stay are unchanged, including the standalone project number `NB-2026-047`.
C7 no old deal value in any XML part of the package.

## Results

| # | Question | Result | Evidence (`run-2026-12-10.log`) |
|---|---|---|---|
| E1 | SuperDoc SDK opens the three real files headlessly | Works (verified) | `E1 open` and `E1 body text length` 4370, 4398, 4427; whole script 2.4 s |
| E3 | SDK replaces values in header, footer, body, tables | Works for text (verified) | 1 replacement in `rId9` (header), 1 in `rId10` (footer), 20 in the body; C2, C6, C7 pass on `sdk-bayside.docx` |
| E3 | SDK next to PAGE and NUMPAGES fields | Not refused, fields kept (verified) | C4 pass on `footer1.xml` (6 `fldChar`) |
| E3 | SDK keeps the markup | No (verified) | C3 fails on all three parts: header runs 3 to 4, footer runs 4 to 12 with `<w:szCs>` added, body `<w:t>` gains `xml:space="preserve"` |
| E4 | SDK writes `dc:title`, leaves the rest | Works (verified) | `documentProperties.update` success; `core.xml` differs only in `dc:title`; `dcterms:modified` still 2013; `app.xml` unchanged |
| E2 | Unchanged SDK round trip | Changes three parts (verified) | Adds `w14:paraId` to every `<w:p>` (49 + 2 + 1); nothing else; 19 parts in, 19 out |
| C5 | Escaping through the SDK | Works (verified) | `sdk-escape.docx`: C5 pass |
| E5 | Direct edit of `<w:t>` text and `dc:title` | All checks pass (verified) | `direct-bayside.docx`: C1 exactly 4 parts changed, C2, C3, C4, C6, C7 pass; 21 text nodes touched |
| C5 | Escaping through the direct edit | Works (verified) | `direct-escape.docx`: C5 pass |
| E5 | Same input gives the same package bytes | Yes with a fixed ZIP timestamp (verified) | `deterministicPackage: true`, two runs, same SHA-256 |
| E6 | Outputs reopen with SuperDoc | Yes (verified) | Body, header, footer and title read back from `direct-bayside`, `direct-escape`, `sdk-bayside`, `direct-long-value` |
| E6 | Outputs reopen with LibreOffice headless | Yes (verified) | `soffice --convert-to pdf` exit 0 for the four files; the PDF text shows the new header, empty signature dates and "Page 3 of 3" (fields recalculated) |
| Split | A value split across two runs: direct edit | Not replaced; verifier fails closed through C2 (verified) | `direct-bayside-split.docx`: C2 fails in body paragraph 12 and header paragraph 0 |
| Split | Same file: raw XML leftover search | Misses it (verified) | No C7 failure on that file: a leftover search must run on text joined across runs, not on raw XML |
| Split | Same file: SuperDoc SDK | Replaces across runs in body and header (verified) | `sdk-bayside-split.docx`: C2 and C7 pass |
| Long | A 2,421-character value | Reopens in both readers (verified) | `direct-long-value.docx`; LibreOffice still 3 pages |
| E7 | SuperDoc shows the generated file read-only in the browser | Yes (observed) | `documentMode: 'viewing'`, no console errors, nothing editable, header, table and bold values rendered |
| E7 | Blanks highlighted in place | Body and table: yes. Header: no (observed) | `superdoc.ui.decorations.highlight(id, { className }).replace(targets)` with targets from `activeEditor.doc.query.match`; 7 body ranges painted; the header match was found but not painted (one attempt) |

Rendering differs by application (observed): SuperDoc in the browser paginates the Bayside file as 2 pages,
LibreOffice as 3. This is why rendered appearance cannot be claimed from the file alone.

## What this means

- SuperDoc can write the output: text, header, footer, title and escaping are correct, and it handles values
  split across runs. It cannot give "markup outside the blanks is byte-identical": it re-serialises the parts
  it touches and restructures runs. A verifier for SuperDoc output would have to compare formatting
  semantically, which is more code and a weaker statement.
- The direct edit gives byte-identical markup outside the edited text nodes and a reproducible package on
  these files, with about 30 lines of code. It does not handle a value split across runs; the verifier catches
  that case instead of letting it through.
- SuperDoc works as a second, independent reader of the generated file and as the in-place viewer.

## Not verified (open risks, not assumptions)

- Opening the outputs in Microsoft Word. Not available on this machine.
- Running the SDK's native host inside a container, on x64 or arm64. Only the Linux x64 host was run, outside a
  container. The host binary is 165 MB on disk.
- Highlighting blanks inside the header or footer in the browser. One attempt did not paint.
- Values inside a field, tracked changes, content controls, text boxes: none exist in the samples and none
  was tested.
- `@superdoc/vue` (2.7.0) was not installed; the browser test used `superdoc` directly.
- Whether Word shows a repair prompt for a file whose ZIP entries carry a fixed timestamp of 2000-01-01.

## Side effects and corrections

- The SDK created a state folder outside the project: `~/.superdoc-cli/state/v1/contexts`. A `stateDir` client
  option exists in the type definitions (`dist/runtime/transport-common.d.ts:55`); it was not tried.
- The first version of `make-split-fixture.mjs` had a regular expression that matched across runs and
  duplicated content; its results were discarded and the fixture was corrected before the results above.
- The signature dates: the SDK path deleted the text (the run disappeared); the direct path left an empty
  `<w:t>` in an unchanged run.
