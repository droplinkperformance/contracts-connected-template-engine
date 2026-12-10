---
name: project-setup
description: Create the project-level Claude Code configuration (CLAUDE.md, .claude/settings.json with allow-listed build/test commands and quality-gate hooks, .gitignore entries) once the stack is chosen.
when_to_use: Only when the user asks to set up Claude Code for the current project.
disable-model-invocation: true
---

# Project-level Claude Code setup

Work in plan mode first and show the proposed files before writing them.

1. Detect the stack and the real commands from the repository (build, test, lint, format, typecheck, run). Do not guess commands that do not exist yet; ask.
2. **`CLAUDE.md`** at the repo root, under 80 lines, only what cannot be derived from the code:
   - one-paragraph purpose of the service and link to the challenge brief inside the repo, if any;
   - exact commands (build, test, single test, lint, format, run);
   - folder map of the layers and where use cases live;
   - project-specific conventions or deviations from the global architecture rules, and why;
   - definition of done (all checks that must pass).
3. **`.claude/settings.json`** (committed):
   - `permissions.allow` for the exact read-only and test commands of this stack (for example `Bash(dotnet test *)`, `Bash(npm run test *)`), nothing broader;
   - `permissions.deny` for `Read(./.env)`, `Read(./.env.*)` and secrets files of this stack;
   - a `PostToolUse` hook with matcher `Edit|Write` that formats only the edited file, using `"$CLAUDE_PROJECT_DIR"` paths;
   - a lint gate before commits: a `PreToolUse` hook with matcher `Bash` running `"$CLAUDE_PROJECT_DIR"/.claude/hooks/pre-commit-lint.sh`. The script reads the hook JSON from stdin, exits 0 unless `tool_input.command` is a `git commit`, runs the project's lint/format **check** command, and exits 2 with the failing output on stderr when it fails (Claude then runs the fix command and retries). It must not modify files itself;
   - optionally a `Stop` hook that runs the fast test suite and blocks with exit code 2 on failure, and returns immediately when the input has `stop_hook_active: true`.
   Hook scripts live in `.claude/hooks/`, are committed, executable, and fail closed (unexpected errors exit 2 with a clear message).
4. **`.gitignore`**: add `.claude/settings.local.json` and `CLAUDE.local.md`.
5. Use `.claude/rules/` with `paths:` frontmatter only for rules that apply to part of the tree.
6. Verify: run each allow-listed command once, run `/context` to confirm the CLAUDE.md is loaded, and report the result.
