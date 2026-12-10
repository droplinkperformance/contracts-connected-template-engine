#!/usr/bin/env bash
# PreToolUse (Bash): before any `git commit`, run the lint and format checks. Never modifies files.
set -euo pipefail
trap 'echo "pre-commit-lint.sh failed unexpectedly at line $LINENO" >&2; exit 2' ERR

: "${CLAUDE_PROJECT_DIR:?CLAUDE_PROJECT_DIR is not set}"
input=$(cat)
cmd=$(jq -r '.tool_input.command // empty' <<<"$input")

# `git commit`, also after && ; | or with `git -C <dir>` / `git -c k=v` options.
if ! grep -Eq '(^|[;&|[:space:](])git([[:space:]]+-[Cc][[:space:]]+[^[:space:]]+)*[[:space:]]+commit([[:space:]]|$)' <<<"$cmd"; then
  exit 0
fi

cd "$CLAUDE_PROJECT_DIR"
if ! out=$( { pnpm lint && pnpm format:check; } 2>&1); then
  echo "Commit blocked: lint or format check failed. Run 'pnpm format' and fix lint errors, then retry." >&2
  echo "$out" | tail -n 60 >&2
  exit 2
fi
exit 0
