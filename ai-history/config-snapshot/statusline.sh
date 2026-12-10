#!/usr/bin/env bash
# Status line for the interview environment: makes it obvious which Claude
# environment, model, folder and branch a session is using.
input=$(cat)
model=$(jq -r '.model.display_name // .model.id // "?"' <<<"$input" 2>/dev/null)
dir=$(jq -r '.workspace.current_dir // .cwd // ""' <<<"$input" 2>/dev/null)
branch=""
if [[ -n "$dir" ]]; then
  branch=$(git -C "$dir" symbolic-ref --quiet --short HEAD 2>/dev/null)
fi
printf 'INTERVIEW · %s · %s%s' "$model" "$(basename "${dir:-?}")" "${branch:+ · $branch}"
