---
name: resume
description: Rebuild the working context of an in-progress task from the repository - active plan, git state, latest review and QA, test status - and summarise done, missing and blocked.
when_to_use: At the start of a new session on a task already in progress, after /clear, or when the user asks where things stand.
argument-hint: "[plan file]"
---

# Resume

Read-only. Do not change files.

1. Find the active plan: `$ARGUMENTS`, else the most recent `docs/plans/*.md` with `Status: Approved`. Read it fully.
2. Git state: current branch, `git status --short`, `git log --oneline -15`, commits ahead/behind the upstream if one exists, and stashes.
3. Latest artifacts: newest files in `docs/reviews/`, `docs/qa/`, `docs/adr/` and `docs/knowledge/inbox.md`. Read their verdicts and open items.
4. Run the fast checks (build and unit tests) and record the real result.
5. Report in English, compact:
   - **Objective** (one line from the plan);
   - **Done**: acceptance criteria met, with evidence;
   - **Missing**: remaining ACs and plan steps, in order;
   - **Blocked / open questions**: with what is needed to unblock;
   - **Current state**: branch, uncommitted changes, checks result;
   - **Suggested next step**.
6. If the plan and the code disagree, say so explicitly instead of picking one.
