#!/usr/bin/env bash
# Stop: run the test suite; block the stop once if it fails. A second stop passes (stop_hook_active).
set -euo pipefail
trap 'echo "stop-tests.sh failed unexpectedly at line $LINENO" >&2; exit 2' ERR

: "${CLAUDE_PROJECT_DIR:?CLAUDE_PROJECT_DIR is not set}"
input=$(cat)
if [[ "$(jq -r '.stop_hook_active // false' <<<"$input")" == "true" ]]; then
  exit 0
fi

cd "$CLAUDE_PROJECT_DIR"
if ! out=$(pnpm test 2>&1); then
  echo "Tests are failing (pnpm test). Fix them before finishing, or say why they are red:" >&2
  echo "$out" | tail -n 40 >&2
  exit 2
fi
exit 0
