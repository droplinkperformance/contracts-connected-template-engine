#!/usr/bin/env bash
# PostToolUse (Edit|Write): format only the edited file with Prettier. .prettierignore is honoured.
set -euo pipefail
trap 'echo "format-edited-file.sh failed unexpectedly at line $LINENO" >&2; exit 2' ERR

: "${CLAUDE_PROJECT_DIR:?CLAUDE_PROJECT_DIR is not set}"
input=$(cat)
file=$(jq -r '.tool_input.file_path // empty' <<<"$input")

[[ -z "$file" ]] && exit 0
case "$file" in
  "$CLAUDE_PROJECT_DIR"/node_modules/* | */node_modules/*) exit 0 ;;
  "$CLAUDE_PROJECT_DIR"/*) ;;
  *) exit 0 ;; # outside the project: not ours to format
esac
[[ -f "$file" ]] || exit 0

cd "$CLAUDE_PROJECT_DIR"
if ! out=$(pnpm exec prettier --write --ignore-unknown --log-level warn "$file" 2>&1); then
  echo "Prettier could not format $file:" >&2
  echo "$out" >&2
  exit 2
fi
exit 0
