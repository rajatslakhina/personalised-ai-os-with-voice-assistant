#!/usr/bin/env python3
"""Layer 2: Stop — rewrite primer.md from the last assistant message
(cheap, no extra model call)."""
import json, sys, datetime
from pathlib import Path

PRIMER = Path.home() / ".claude" / "primer.md"

def last_assistant_text(transcript_path):
    try:
        last = ""
        for line in Path(transcript_path).read_text().splitlines():
            try:
                e = json.loads(line)
            except Exception:
                continue
            if e.get("type") == "assistant":
                msg = e.get("message", {})
                for c in msg.get("content", []):
                    if c.get("type") == "text":
                        last = c["text"]
        return last
    except Exception:
        return ""

def main():
    data = json.load(sys.stdin)
    txt = last_assistant_text(data.get("transcript_path", ""))
    if not txt:
        sys.exit(0)
    keep = []
    if PRIMER.exists():
        lines = PRIMER.read_text().splitlines()
        if "## Standing decisions" in lines:
            keep = lines[lines.index("## Standing decisions"):]
    now = datetime.datetime.now().strftime("%Y-%m-%d %H:%M")
    body = (f"# Primer — auto-updated {now}\n\n## Last state\n"
            f"{txt[-2000:]}\n\n" + "\n".join(keep) + "\n")
    PRIMER.write_text(body)
    sys.exit(0)

if __name__ == "__main__":
    main()
