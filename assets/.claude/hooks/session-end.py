#!/usr/bin/env python3
"""Layer 4 + vault: SessionEnd — extract patterns to hindsight.md
(100-entry rolling cap) AND write a session note into the Obsidian vault."""
import json, os, sys, datetime, re
from pathlib import Path

CLAUDE = Path.home() / ".claude"
HINDSIGHT = CLAUDE / "hindsight.md"
CAP = 100
VAULT = Path(os.environ.get("OBSIDIAN_VAULT", "")) if os.environ.get("OBSIDIAN_VAULT") else None

def load_transcript(path):
    ev = []
    try:
        for line in Path(path).read_text().splitlines():
            try: ev.append(json.loads(line))
            except Exception: pass
    except Exception:
        pass
    return ev

def summarize(events):
    tools, errors, edits, texts = {}, 0, {}, []
    for e in events:
        if e.get("type") == "assistant":
            for c in e.get("message", {}).get("content", []):
                if c.get("type") == "tool_use":
                    tools[c.get("name","?")] = tools.get(c.get("name","?"), 0) + 1
                    fp = (c.get("input") or {}).get("file_path") or (c.get("input") or {}).get("path")
                    if fp: edits[fp] = edits.get(fp, 0) + 1
                elif c.get("type") == "text":
                    texts.append(c["text"])
        if e.get("type") == "user":
            for c in e.get("message", {}).get("content", []) if isinstance(e.get("message",{}).get("content"), list) else []:
                if c.get("type") == "tool_result" and c.get("is_error"):
                    errors += 1
    return tools, errors, edits, texts

def append_hindsight(entry):
    header = ("# Hindsight — learned patterns (rolling, max %d)\n"
              "# Do not edit above the line.\n"
              "# ───────────────────────────────────────\n\n" % CAP)
    body = HINDSIGHT.read_text() if HINDSIGHT.exists() else ""
    if body.startswith("# Hindsight"):
        m = re.search(r"^### ", body, re.M)
        body = body[m.start():] if m else ""
    blocks = ["### " + b for b in body.split("### ") if b.strip()]
    blocks.append(entry)
    HINDSIGHT.write_text(header + "\n".join(blocks[-CAP:]) + "\n")

def write_vault_note(sid, tools, errors, edits, texts):
    if not VAULT or not VAULT.exists():
        return
    d = VAULT / "sessions"
    d.mkdir(parents=True, exist_ok=True)
    now = datetime.datetime.now()
    hot = sorted(edits.items(), key=lambda x: -x[1])[:8]
    note = (f"---\ndate: {now.isoformat(timespec='minutes')}\nsession: {sid}\n"
            f"errors: {errors}\ntags: [session]\n---\n\n"
            f"# Session {now:%Y-%m-%d %H:%M}\n\n"
            f"**Tools:** {', '.join(f'{k}×{v}' for k,v in tools.items()) or 'none'}\n\n"
            f"**Hot files:**\n" + "\n".join(f"- {f} ({n})" for f, n in hot) +
            f"\n\n**Closing summary:**\n{(texts[-1][-1500:] if texts else 'n/a')}\n")
    (d / f"{now:%Y-%m-%d}-{sid[:8]}.md").write_text(note)
    if errors >= 3:
        ml = VAULT / "changelog" / "mistakes.md"
        ml.parent.mkdir(parents=True, exist_ok=True)
        with ml.open("a") as f:
            f.write(f"\n### {now:%Y-%m-%d %H:%M} — session {sid[:8]}: "
                    f"{errors} tool errors; hot files: "
                    f"{', '.join(f for f,_ in hot[:3]) or 'n/a'}\n")

def main():
    data = json.load(sys.stdin)
    sid = data.get("session_id", "unknown")
    events = load_transcript(data.get("transcript_path", ""))
    if len(events) < 5:
        sys.exit(0)
    tools, errors, edits, texts = summarize(events)
    notable = errors > 0 or any(v >= 3 for v in edits.values())
    if notable:
        now = datetime.datetime.now().strftime("%Y-%m-%d %H:%M")
        entry = (f"{now} — session {sid[:8]}\n"
                 f"- errors: {errors}; heavy edits: "
                 f"{[f for f, v in edits.items() if v >= 3][:5]}\n")
        append_hindsight(entry)
    write_vault_note(sid, tools, errors, edits, texts)
    sys.exit(0)

if __name__ == "__main__":
    main()
