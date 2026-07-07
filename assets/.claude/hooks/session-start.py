#!/usr/bin/env python3
"""Layer 3: SessionStart — inject git state + primer + hindsight tail
+ pending discovered projects as additionalContext."""
import json, os, subprocess, sys, pathlib
from pathlib import Path

CLAUDE = Path.home() / ".claude"

def git_state(cwd):
    try:
        def g(*a): return subprocess.run(["git", *a], cwd=cwd, capture_output=True,
                                         text=True, timeout=5).stdout.strip()
        if not g("rev-parse", "--is-inside-work-tree"): return ""
        return (f"branch: {g('rev-parse','--abbrev-ref','HEAD')}\n"
                f"status:\n{g('status','--short')[:1500]}\n"
                f"last 5 commits:\n{g('log','--oneline','-5')}")
    except Exception:
        return ""

def read(p, tail=None):
    try:
        t = Path(p).read_text()
        return "\n".join(t.splitlines()[-tail:]) if tail else t
    except Exception:
        return ""

def inbox(vault):
    try:
        f = pathlib.Path(vault) / "changelog" / "inbox.md"
        items = [l for l in f.read_text().splitlines() if l.startswith("- [ ]")]
        if items:
            return ("VOICE/DASHBOARD INBOX (unprocessed commands — action or "
                    "triage them, then mark - [x]):\n" + "\n".join(items[-10:]))
    except Exception:
        pass
    return ""

def pending_projects():
    p = CLAUDE / "pending-projects.json"
    try:
        items = json.loads(p.read_text())
        if items:
            lst = "\n".join(f"- {i['path']} (seen {i['seen']})" for i in items)
            return ("NEW PROJECTS DETECTED (not in vault). Ask the user "
                    "whether to run /register-project:\n" + lst)
    except Exception:
        pass
    return ""

def main():
    data = json.load(sys.stdin)
    cwd = data.get("cwd", os.getcwd())
    parts = []
    gs = git_state(cwd)
    if gs: parts.append("## Git state\n" + gs)
    pr = read(CLAUDE / "primer.md")
    if pr: parts.append("## Primer (Layer 2)\n" + pr)
    hs = read(CLAUDE / "hindsight.md", tail=40)
    if hs: parts.append("## Hindsight tail (Layer 4)\n" + hs)
    ib = inbox(os.environ.get("OBSIDIAN_VAULT", Path.home() / "ObsidianVault"))
    if ib: parts.append("## Inbox\n" + ib)
    pp = pending_projects()
    if pp: parts.append("## Discovery queue\n" + pp)
    print(json.dumps({"hookSpecificOutput": {
        "hookEventName": "SessionStart",
        "additionalContext": "\n\n".join(parts)[:12000]}}))

if __name__ == "__main__":
    main()
