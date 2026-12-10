---
name: learn
description: Record a project learning in docs/knowledge/inbox.md (add), or verify inbox items against the code and promote them into curated knowledge notes (promote).
when_to_use: Only when the user asks to record or promote a learning.
argument-hint: "add <learning> | promote"
disable-model-invocation: true
---

# Learn

Mode and text: `$ARGUMENTS`.

## add

Append one entry to `docs/knowledge/inbox.md` (create it with a `# Inbox` heading if missing):

```markdown
## <YYYY-MM-DD> — <short title>
- Learning: <one or two sentences>
- Source: <path:line | command + output excerpt | user>
- Confidence: verified | observed | user-confirmed | inferred
```

Do not record secrets, personal data or anything already documented in the project.

## promote

For each inbox entry:
1. Verify it against the current code or by running a command. Record the evidence.
2. Classify: `promote` (verified and useful), `discard` (wrong or obsolete — say why), `keep` (still unverified).
3. For `promote`, propose the exact change to `docs/knowledge/<topic>.md` (new or existing note), with frontmatter:

```yaml
---
kind: decision | convention | pitfall | domain | integration
confidence: verified | observed | user-confirmed
source: <evidence>
recorded: <YYYY-MM-DD>
revalidate_after: <YYYY-MM-DD>
---
```

4. Show all proposed changes and wait for explicit ok. Then apply them and move processed entries to `docs/knowledge/inbox-archive.md` with their outcome.
5. Knowledge notes stay short (one topic each). If a note becomes a rule that must always hold, propose moving it to the project CLAUDE.md, a path-scoped rule or a hook instead.
