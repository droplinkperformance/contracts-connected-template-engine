"""PreToolUse guard for Bash in the interview environment.

Reads the hook payload from stdin. Exit 0 allows the command (normal permission
rules still apply); exit 2 blocks it and the reason on stderr goes to Claude.

What it blocks:
- git push to anything other than ghd:droplinkperformance/contracts-connected-*,
  and force/mirror/delete pushes;
- git remotes set to any other URL;
- overriding the SSH, AWS or gh/glab isolation set by the launcher;
- touching credential stores and other Claude instances' config;
- changing or deleting session transcripts and their backups;
- skipping checks (--no-verify, commit -n) and amending a commit already pushed.

It fails closed: an unreadable payload or an internal error blocks the command.

This is a safety net against mistakes, not a security boundary: a determined
command can always be written in a form these patterns do not recognise.
"""

import json
import os
import re
import shlex
import subprocess
import sys

ALLOWED_REMOTE = re.compile(
    r"^(?:ssh://)?(?:git@)?ghd[:/]droplinkperformance/contracts-connected-[A-Za-z0-9._-]+?(?:\.git)?/?$"
)

# Paths that must never be read or written from this environment.
SENSITIVE_PATHS = [
    r"\.ssh/",
    r"\.aws(/|\b)",
    r"\.config/gh\b",
    r"\.config/glab-cli\b",
    r"\.config/Claude\b",
    r"\.config-claude-(?!interview)",
    r"\.claude-(?!interview)[A-Za-z0-9_-]+",
    r"(?:~|\$HOME|\$\{HOME\}|/home/[^/\s]+)/\.claude(?:\.json|(?![\w-]))",
    r"\.credentials\.json",
]

# Overrides of the isolation the launcher sets up.
ISOLATION_OVERRIDES = [
    (r"\bGIT_SSH(?:_COMMAND)?\s*=", "overriding GIT_SSH_COMMAND"),
    (r"\bcore\.sshCommand\b", "changing core.sshCommand"),
    (r"\bssh\s+[^|;&]*-F\b", "using another SSH config"),
    (r"\bSSH_AUTH_SOCK\s*=", "changing SSH_AUTH_SOCK"),
    (r"\bssh-add\b", "changing the ssh-agent"),
    (r"\bAWS_[A-Z_]+\s*=", "setting AWS variables"),
    (r"\b(?:GH|GLAB)_CONFIG_DIR\s*=", "changing gh/glab config"),
    (r"\b(?:GH|GITHUB|GITLAB|GLAB)_TOKEN\s*=", "setting a forge token"),
    (r"\bCLAUDE_CONFIG_DIR\s*=", "changing CLAUDE_CONFIG_DIR"),
    (r"\bANTHROPIC_[A-Z_]+\s*=", "setting Anthropic credentials"),
    (r"\bCLAUDE_CODE_(?:OAUTH_TOKEN|USE_BEDROCK|USE_VERTEX|USE_FOUNDRY)\s*=", "changing Claude auth"),
    (r"\benv\s+-u\b", "unsetting launcher variables"),
    (r"(?i)insteadOf", "rewriting git URLs"),
    (r"\bGIT_CONFIG", "overriding git config through the environment"),
]

TRANSCRIPT_PATHS = r"(?:\.claude-interview/projects|ai-history/raw|ai-history/(?:SHA256SUMS|MANIFEST\.json))"
MUTATING = r"(?:\brm\b|\bmv\b|\btruncate\b|\bshred\b|\bsed\s+-i|\bperl\s+-[a-z]*i|\bdd\b|\bchmod\b|\btee\b|>)"


def block(reason):
    print(f"Blocked by the interview guard: {reason}.", file=sys.stderr)
    sys.exit(2)


def git_output(cwd, *args):
    try:
        result = subprocess.run(
            ["git", "-C", cwd, *args],
            capture_output=True,
            text=True,
            timeout=5,
        )
    except (OSError, subprocess.TimeoutExpired):
        return None
    if result.returncode != 0:
        return None
    return result.stdout.strip()


def push_urls(cwd, remote):
    out = git_output(cwd, "remote", "get-url", "--push", "--all", remote)
    if out is None:
        return None
    return [line for line in out.splitlines() if line]


def default_push_remote(cwd):
    branch = git_output(cwd, "symbolic-ref", "--quiet", "--short", "HEAD")
    keys = []
    if branch:
        keys.append(f"branch.{branch}.pushRemote")
    keys.append("remote.pushDefault")
    if branch:
        keys.append(f"branch.{branch}.remote")
    for key in keys:
        value = git_output(cwd, "config", "--get", key)
        if value:
            return value
    return "origin"


def split_segments(command):
    # Good enough to look at each simple command of a pipeline/list on its own.
    return [s for s in re.split(r"&&|\|\||;|\||\n", command) if s.strip()]


def tokens_of(segment):
    try:
        return shlex.split(segment)
    except ValueError:
        return segment.split()


def git_subcommand(tokens):
    """Return (git -C dir or None, subcommand, rest) for a git invocation."""
    if not tokens:
        return None
    i = 0
    while i < len(tokens) and re.match(r"^[A-Za-z_][A-Za-z0-9_]*=", tokens[i]):
        i += 1
    if i >= len(tokens) or os.path.basename(tokens[i]) != "git":
        return None
    i += 1
    chdir = None
    while i < len(tokens) and tokens[i].startswith("-"):
        opt = tokens[i]
        if opt == "-C" and i + 1 < len(tokens):
            chdir = tokens[i + 1]
            i += 2
            continue
        if opt == "-c" and i + 1 < len(tokens):
            i += 2
            continue
        i += 1
    if i >= len(tokens):
        return None
    return chdir, tokens[i], tokens[i + 1 :]


def check_push(cwd, chdir, args, has_cd):
    flags = [a for a in args if a.startswith("-")]
    positional = []
    skip = False
    for a in args:
        if skip:
            skip = False
            continue
        if a in ("-o", "--push-option", "--repo", "--receive-pack", "--exec"):
            if a in ("--repo", "--receive-pack", "--exec"):
                block(f"git push {a} is not allowed")
            skip = True
            continue
        if a.startswith("-"):
            continue
        positional.append(a)

    for f in flags:
        if f in ("-f", "--force", "--mirror", "-d", "--delete", "--prune", "--all") or f.startswith(
            ("--force", "--repo=", "--receive-pack=", "--exec=")
        ) or (re.match(r"^-[a-zA-Z]+$", f) and ("f" in f or "d" in f)):
            block(f"git push with {f} is not allowed")
    if any(p.startswith("+") or (":" in p and p.split(":", 1)[0] == "") for p in positional[1:]):
        block("force or delete refspecs are not allowed")

    if has_cd and not chdir:
        block("run git push from the project root without 'cd', so the remote can be checked")

    workdir = chdir if chdir else cwd
    if chdir and not os.path.isabs(chdir):
        workdir = os.path.join(cwd, chdir)

    remote = positional[0] if positional else default_push_remote(workdir)
    if ALLOWED_REMOTE.match(remote):
        return
    urls = push_urls(workdir, remote)
    if not urls:
        block(f"could not resolve remote '{remote}'")
    for url in urls:
        if not ALLOWED_REMOTE.match(url):
            block(f"remote '{remote}' points to {url}, outside ghd:droplinkperformance/contracts-connected-*")


def check_remote(args):
    if not args:
        return
    action = args[0]
    if action in ("add", "set-url"):
        urls = [a for a in args[1:] if not a.startswith("-")]
        if action == "add":
            urls = urls[1:]  # skip the remote name
        else:
            urls = urls[1:]
        for url in urls:
            if not ALLOWED_REMOTE.match(url):
                block(f"remote URL {url} is outside ghd:droplinkperformance/contracts-connected-*")


def check_commit(cwd, chdir, args):
    if any(re.match(r"^-[a-zA-Z]*n[a-zA-Z]*$", a) for a in args):
        block("git commit -n skips the project's checks")
    if "--amend" not in args:
        return
    workdir = chdir if chdir else cwd
    if chdir and not os.path.isabs(chdir):
        workdir = os.path.join(cwd, chdir)
    upstream = git_output(workdir, "rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{upstream}")
    if not upstream:
        return  # nothing published yet on this branch
    try:
        published = subprocess.run(
            ["git", "-C", workdir, "merge-base", "--is-ancestor", "HEAD", "@{upstream}"],
            capture_output=True,
            timeout=5,
        ).returncode == 0
    except (OSError, subprocess.TimeoutExpired):
        block("could not check whether HEAD was already pushed")
    if published:
        block("--amend would rewrite a commit that was already pushed")


def main():
    try:
        payload = json.load(sys.stdin)
    except (json.JSONDecodeError, ValueError):
        block("could not read the hook payload")
    if not isinstance(payload, dict):
        block("unexpected hook payload")
    if payload.get("tool_name") != "Bash":
        return 0
    command = (payload.get("tool_input") or {}).get("command") or ""
    cwd = payload.get("cwd") or os.getcwd()

    for pattern in SENSITIVE_PATHS:
        if re.search(pattern, command):
            block("the command touches credentials or another Claude environment")

    for pattern, what in ISOLATION_OVERRIDES:
        if re.search(pattern, command):
            block(what)

    if re.search(TRANSCRIPT_PATHS, command) and re.search(MUTATING, command):
        block("session transcripts and their backups must stay unedited")

    segments = split_segments(command)
    has_cd = any(re.match(r"^\s*(cd|pushd)\b", s) for s in segments)
    for segment in segments:
        parsed = git_subcommand(tokens_of(segment))
        if not parsed:
            if re.search(r"\bgit\b.*\bpush\b", segment):
                block("git push must be a plain 'git push ...' command")
            continue
        chdir, sub, rest = parsed
        if sub in ("push", "commit", "merge", "rebase", "am") and "--no-verify" in rest:
            block("--no-verify skips the project's checks")
        if sub == "push":
            check_push(cwd, chdir, rest, has_cd)
        elif sub == "commit":
            check_commit(cwd, chdir, rest)
        elif sub == "remote":
            check_remote(rest)
        elif sub == "config" and any(re.match(r"^(remote\..*\.(push)?url|url\..*)$", a) for a in rest):
            block("changing remote URLs through git config is not allowed")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as exc:  # fail closed: an unexpected error must not let the command through
        block(f"internal guard error ({type(exc).__name__}); fix the guard before retrying")
