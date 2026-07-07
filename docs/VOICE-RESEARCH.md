# Voice + coding assistant landscape (researched 2026-07-06)

## Where personalised-ai-os-with-voice-assistant sits
Our v0.3 voice layer = browser Web Speech (STT) + speechSynthesis (TTS)
+ command inbox into Claude Code. Below: what the field does and what
we adopt next.

## Tools worth knowing
- **Claude Code voice mode** (Anthropic, Mar 2026) — voice directly in
  the agent. Adopt: use it for agentic coding; our orb handles the
  OS-level tasks/inbox instead of competing.
- **Wispr Flow** — polished paid dictation, syntax-aware, Cursor/
  system-wide. Benchmark for accuracy.
- **superwhisper / Parler** — offline Whisper on macOS; privacy-first.
  Our whisper.cpp roadmap equivalent.
- **Typeless** (Nov 2025) — zero-retention cloud STT, 100+ languages,
  code-switching (useful for Hinglish), mobile support.
- **Willow for Developers** (Feb 2026) — codebase-aware STT, ~200ms.
- **Talon** — full hands-free command grammar (accessibility-grade).
- **Serenade** — open-source speech-to-code engine; open protocol.
- **justspeaktoit** — free, Deepgram-based, push-to-talk menu bar;
  pipes into Claude Code.
- **Aider** — voice mode inside a git-native CLI agent.

## Feature-gap analysis → our roadmap
1. **Wake word** ("Jarvis…") — none of the coding tools do this well;
   openWakeWord/Porcupine + menu-bar Swift app. [v0.4]
2. **Barge-in** (interrupt TTS by speaking) — enterprise voice stacks
   have it; add: cancel speechSynthesis on SR start. [v0.4, trivial]
3. **Custom vocabulary** (project names, "SwiftUI", "Embrace") — Wispr/
   Typeless strength; browser SR can't; comes free with whisper.cpp
   initial_prompt. [v0.5]
4. **Offline STT** — whisper.cpp small.en on the M5 Max is faster than
   realtime; removes browser dependency + secure-context constraint. [v0.5]
5. **Voice → agent piping** — pattern proven by justspeaktoit: STT →
   `claude -p`. Our inbox already does the async version; add a live
   "talk to Claude Code" mode. [v0.5]
6. **Session narration** (TTS reads agent progress) — rare in the
   field; we can read SessionEnd summaries aloud. [v0.6]

## What we deliberately skip
Telephony/CCaaS voice platforms (Vapi/Cognigy class) — wrong domain.
Full hands-free syntax dictation (Talon-style) — vibe-coding via agent
prompts made per-symbol dictation unnecessary for our use case.
