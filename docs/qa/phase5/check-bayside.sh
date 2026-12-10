#!/usr/bin/env bash
# Phase 5 QA: checks on the Bayside contract downloaded from the app.
# Usage: bash docs/qa/phase5/check-bayside.sh "<generated .docx>" "<baseline .docx>"
# Read-only on both files. Exit code 1 if any check fails.
set -u
FILE="$1"
BASE="$2"
fail=0
say() { printf '%s | %s | %s\n' "$1" "$2" "$3"; [ "$3" = PASS ] || fail=1; }

echo "file: $(basename "$FILE")  bytes: $(stat -c %s "$FILE")  sha256: $(sha256sum "$FILE" | cut -d' ' -f1)"
echo "type: $(file -b "$FILE")"

# Every Palmetto deal value, in the forms the baseline uses.
OLD=(
  'Palmetto' 'PALMETTO' '1925 Old Tampa Highway' 'Lakeland' 'Angela Brooks-Whitfield' 'Managing Member'
  'NB-2026-047-SC-005' 'SC-005' 'October 30, 2026' 'May 11, 2026' 'June 1, 2026' '05/11/2026'
  '412,750' 'Four Hundred Twelve' 'CBC1261544' 'Metal Framing' 'Drywall' 'Cold-formed'
)
NEW=(
  'Bayside Concrete Co.' 'BAYSIDE CONCRETE CO.' '5100 Gandy Blvd, Tampa, FL 33611' 'Luis Ferreira' 'Owner'
  'NB-2026-047-SC-006' 'November 20, 2026' 'June 22, 2026' 'July 13, 2026' '$638,000.00'
  'Six Hundred Thirty-Eight Thousand and 00/100 Dollars' 'CGC1533310' 'Concrete Work'
  'Concrete foundations and slab on grade.' 'five percent (5%)' 'Lakewood Elementary School Addition'
)

# Text of each part with the tags removed, so a value split across runs is still found.
parts=$(unzip -Z1 "$FILE")
# unzip reads [ and ] in a member name as a pattern, so they are escaped ([Content_Types].xml).
raw_of() { unzip -p "$1" "$(printf '%s' "$2" | sed -e 's/\[/\\[/g' -e 's/\]/\\]/g')"; }
text_of() { raw_of "$1" "$2" | sed -e 's/<[^>]*>//g' -e 's/&amp;/\&/g'; }

echo "--- parts ($(echo "$parts" | wc -l))"
if [ "$(unzip -Z1 "$FILE" | sort)" = "$(unzip -Z1 "$BASE" | sort)" ]; then
  say parts 'same part names as the baseline' PASS
else
  say parts 'part names differ from the baseline' FAIL
fi

hits=0
for p in $parts; do
  for v in "${OLD[@]}"; do
    n=$( { raw_of "$FILE" "$p" | grep -a -o -F -- "$v"; text_of "$FILE" "$p" | grep -a -o -F -- "$v"; } | wc -l)
    if [ "$n" -gt 0 ]; then echo "  OLD VALUE \"$v\" in $p ($n)"; hits=$((hits + n)); fi
  done
done
[ "$hits" -eq 0 ] && say old-values "no Palmetto value in any of the parts (${#OLD[@]} values searched, raw and tag-stripped)" PASS \
  || say old-values "$hits occurrence(s) of old values" FAIL

for v in "${OLD[@]}"; do
  case "$(basename "$FILE")" in *"$v"*) say file-name "old value \"$v\" in the file name" FAIL ;; esac
done
say file-name "$(basename "$FILE")" PASS

left=$(for p in $parts; do text_of "$FILE" "$p" | grep -a -o -E '\[[A-Z][A-Za-z .]+\]'; done | sort -u | tr '\n' ' ')
[ -z "$left" ] && say placeholders 'no [label] placeholder left' PASS || say placeholders "left: $left" FAIL

doc=$(text_of "$FILE" word/document.xml; for p in $parts; do case "$p" in word/header*|word/footer*) text_of "$FILE" "$p" ;; esac; done)
for v in "${NEW[@]}"; do
  n=$(printf '%s' "$doc" | grep -a -o -F -- "$v" | wc -l)
  [ "$n" -gt 0 ] && say "new: $v" "$n occurrence(s) in body, header and footer" PASS || say "new: $v" 'not found' FAIL
done

title=$(unzip -p "$FILE" docProps/core.xml | grep -o '<dc:title>[^<]*</dc:title>')
[ "$title" = '<dc:title>Subcontract NB-2026-047-SC-006</dc:title>' ] && say title "$title" PASS || say title "$title" FAIL

python3 -I - "$FILE" <<'EOF' && say well-formed 'every XML part parses' PASS || say well-formed 'a part does not parse' FAIL
import sys, zipfile, xml.parsers.expat as expat
z = zipfile.ZipFile(sys.argv[1]); bad = 0
for n in z.namelist():
    if n.endswith(('.xml', '.rels')):
        try: expat.ParserCreate().Parse(z.read(n), True)
        except expat.ExpatError as e: print('  NOT WELL-FORMED', n, e); bad += 1
sys.exit(1 if bad else 0)
EOF

echo "--- signature dates (text around 'Date:')"
text_of "$FILE" word/document.xml | grep -a -o -E 'Date:.{0,24}' | head -4

exit $fail
