#!/usr/bin/env sh
# Re-runs the whole spike. Usage (from spikes/docx):  npm ci && sh run.sh
# "RESULT: FAIL" lines for the SuperDoc writer are the finding (markup check C3), not a script error.
set -u
B=../../challenge/docs/subcontract-palmetto-drywall.docx
RT=out/sdk-roundtrip-subcontract-palmetto-drywall.docx
mkdir -p out/pdf

echo "== versions"
node --version
node -e "for (const p of ['@superdoc/sdk','superdoc','fflate','vite']) console.log(p, JSON.parse(require('fs').readFileSync('node_modules/'+p+'/package.json','utf8')).version)"

echo "== E1 E2 E3 E4: SuperDoc SDK"
node e1-e3-e4-sdk.mjs | cut -c1-260
node e1-e3-e4-sdk.mjs --escape | grep -i 'ERR\|refused\|save' | cut -c1-160

echo "== verify SuperDoc output"
node verify.mjs $B out/sdk-bayside.docx
echo "== verify SuperDoc escaping"
node verify.mjs $B out/sdk-escape.docx --escape | grep 'C5\|RESULT'

echo "== E2 markup added by an unchanged SuperDoc round trip"
for p in word/document.xml word/header1.xml word/footer1.xml; do node diff-markup.mjs $B $RT $p | head -4; done
echo "== markup changed by SuperDoc edits"
for p in word/header1.xml word/footer1.xml word/document.xml; do node diff-markup.mjs $RT out/sdk-bayside.docx $p; done

echo "== E5 direct edit"
node e5-direct.mjs
node verify.mjs $B out/direct-bayside.docx
node verify.mjs $B out/direct-escape.docx --escape | grep 'C5\|RESULT'

echo "== split runs: direct writer"
node make-split-fixture.mjs
SPIKE_BASELINE=out/fixture-split-runs.docx SPIKE_TAG=-split node e5-direct.mjs >/dev/null
node verify.mjs out/fixture-split-runs.docx out/direct-bayside-split.docx | grep -v '  ok'
echo "== split runs: SuperDoc writer"
SPIKE_BASELINE=out/fixture-split-runs.docx SPIKE_TAG=-split node e1-e3-e4-sdk.mjs | grep -i 'ERR\|refused'
node verify.mjs out/fixture-split-runs.docx out/sdk-bayside-split.docx | grep 'C2\|C7\|RESULT'

echo "== long value"
node e5b-long-value.mjs

echo "== E6 reopen with SuperDoc"
node e6-reopen.mjs out/direct-bayside.docx out/direct-escape.docx out/sdk-bayside.docx out/direct-long-value.docx | cut -c1-330
if command -v soffice >/dev/null; then
  echo "== E6 reopen with LibreOffice"
  for f in direct-bayside direct-escape sdk-bayside direct-long-value; do
    soffice --headless --convert-to pdf --outdir out/pdf out/$f.docx >/dev/null 2>&1
    echo "$f exit=$?"
  done
fi
echo "== E7 is manual: npm run viewer, then open http://127.0.0.1:5199/?file=direct-bayside.docx"
