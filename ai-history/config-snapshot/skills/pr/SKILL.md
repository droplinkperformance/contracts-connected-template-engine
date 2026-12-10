---
name: pr
description: Prepare a delivery - full checks, lint fix and check, Conventional Commit and a pull request description in docs/pr - stopping before any push.
when_to_use: Only when the user asks to commit, prepare a PR or deliver.
argument-hint: "[plan file]"
disable-model-invocation: true
---

# Prepare delivery

Input: `$ARGUMENTS` or the most recent approved plan in `docs/plans/`.

1. **Preconditions**: the latest review verdict is `approved` or `approved_with_reservations`, and the latest QA verdict is `PASS`. If not, list what is missing and ask whether to continue anyway.
2. **Checks**: run the project's definition-of-done commands (build, tests, typecheck). For lint/format run fix, then check; repeat until check is clean. If it cannot be made clean, stop and report: never commit with failing checks and never use `--no-verify`.
3. **Diff hygiene**: `git status` and `git diff --stat`. No secrets, no generated or local files (`.env`, `settings.local.json`, `CLAUDE.local.md`, build output), no unrelated changes. Ask before including anything outside the plan's scope.
4. **Commit**: propose Conventional Commit message(s) (`type(scope): summary`, imperative, English, body explaining why). Show them and wait for explicit ok, then commit.
5. **PR description** in `docs/pr/<plan-slug>.md`:

```markdown
## What
## Why
## How to test
Exact commands and requests, expected results.
## Acceptance criteria
- [x] AC1 — evidence (test or QA scenario)
## Risks and rollback
## Environment variables
List added/changed variables, or "None".
## Out of scope / follow-ups
```

6. **Stop before pushing.** Show the branch, the commits that would be pushed (`git log --oneline @{upstream}..HEAD`, or all commits if there is no upstream) and the target remote. Push only after the user explicitly asks, with `git push origin <branch>` (set upstream on the first push). The PR itself is opened by the user in the browser using `docs/pr/<plan-slug>.md`.
