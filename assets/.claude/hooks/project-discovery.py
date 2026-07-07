#!/usr/bin/env python3
"""Discovery daemon (launchd, every 30 min): scan roots for .git dirs
not registered in the vault; queue them for the SessionStart hook."""
import json, os, datetime
from pathlib import Path

ROOTS = [Path.home() / "dev"]           # add more scan roots here
CLAUDE = Path.home() / ".claude"
QUEUE = CLAUDE / "pending-projects.json"
VAULT = Path(os.environ.get("OBSIDIAN_VAULT", str(Path.home() / "ObsidianVault")))

def registered_paths():
    reg = set()
    pdir = VAULT / "projects"
    if pdir.exists():
        for note in pdir.glob("*.md"):
            for line in note.read_text().splitlines():
                if line.startswith("path:"):
                    reg.add(os.path.expanduser(line.split("path:",1)[1].strip()))
    return reg

def main():
    reg = registered_paths()
    try:
        queue = {i["path"]: i for i in json.loads(QUEUE.read_text())}
    except Exception:
        queue = {}
    for root in ROOTS:
        if not root.exists(): continue
        for git in root.glob("*/.git"):
            p = str(git.parent)
            if p not in reg and p not in queue:
                queue[p] = {"path": p,
                            "seen": datetime.datetime.now().strftime("%Y-%m-%d")}
    queue = {p: i for p, i in queue.items() if p not in reg}
    QUEUE.write_text(json.dumps(list(queue.values()), indent=2))

if __name__ == "__main__":
    main()
