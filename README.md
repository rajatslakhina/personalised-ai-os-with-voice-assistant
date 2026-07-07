# personalised-ai-os-with-voice-assistant v0.5

**Start here → [docs/SETUP.md](docs/SETUP.md)** — install, onboarding
interview, credentials (env files + logins), dashboard auth.

Local-first AI System OS on Claude Code: a Jarvis-style command center
(voice orb + tasks), an Obsidian second brain with 5-layer memory,
a governance pipeline (interview → plans → council → approval → gated
implementation), hybrid recall, project auto-discovery, and GitHub /
Slack / Gmail integration hooks.

## The assistant (JARVIS-class persona)
Named by you at onboarding (default "Friday"). Personality contract in
CLAUDE.md §Persona: knows you from the vault; speaks like a human
(short, contractions, no filler, barge-in supported — talk over it and
it yields); gives honest opinions without sugarcoating; **disagrees
and commits** — states dissent once, then executes your decision fully,
recording both sides in the ADR dissent log; mentors toward your
stated growth goals. Tone layer only: the underlying model's ethics
still hold.

## Quick start (one command — installs its own prerequisites)
```bash
git clone <repo> && cd personalised-ai-os-with-voice-assistant
./bootstrap.sh     # checks/installs git+python3 (Xcode CLT) and Node 20
                   # (nvm, no sudo) with your approval, then: install →
                   # onboarding interview → password → doctor → daemon
```
Manual: `npm run setup` · `npm run doctor` · `npm run daemon` · `npm run sync`

## Command center (dashboard)
- **Center:** circular voice assistant — tap the orb or hold Space.
  States: idle / listening / thinking / speaking. Uses the browser's
  Web Speech API (STT) + speechSynthesis (talk-back). Below it, an
  expandable text box takes the same commands typed.
- **Right, panel 1:** tasks grouped Ongoing / Pending / Completed
  (add, ▶ start, ✓ complete, ✕ delete).
- **Right, panel 2:** subtask breakdown of the selected ongoing task
  with progress bar.
- **Left rail:** Schedule (recent sessions), Costs, Second-brain
  search, Web search, GitHub/community search; bottom — GitHub, Slack,
  Gmail with live status dots.
- **Light/dark mode:** ◐ toggle, follows system preference by default.

### Commands (voice or text)
`add task <title>` · `search <query>` (second brain) · `status` ·
anything else → queued to the **vault inbox** and injected into your
next Claude Code session (Claude is the brain; the daemon stays dumb —
single-writer principle, ADR-0006).

## Integrations
Config file: `~/.paios/integrations.json` (`chmod 600`, never
commit; migrating secrets to macOS Keychain is on the roadmap).
```json
{
  "github": { "token": "ghp_…  (PAT: repo, read:user, notifications)" },
  "slack":  { "botToken": "xoxb-…  (chat:write)", "channel": "#dev" },
  "gmail":  { "connected": false }
}
```
- **GitHub:** status + `/api/github/notifications`; test button calls
  `GET /user`.
- **Slack:** test button calls `auth.test`; posting hooks ready.
- **Gmail:** requires OAuth — easiest path is Claude's Gmail MCP
  connector (Claude reads mail during sessions; the daemon never holds
  Google credentials). Direct OAuth client is a roadmap item.

## Architecture
```
packages/cli            zero-dep setup wizard (recommended/custom) + doctor
packages/daemon         node:http server — dashboard, tasks, search,
                        integrations, command inbox
packages/memory-bridge  vault → index one-way sync (ADR-0006);
                        local backend shipped, ruflo adapter boundary
assets/                 CLAUDE.md, skills, agents, commands, hooks,
                        vault schema, dashboard
docs/                   ADRs, attribution, hybrid-memory design
```

## Memory & governance
- 5-layer hooks are the ONLY memory writer; the Obsidian vault is the
  source of truth; search indexes are disposable (ADR-0006).
- Pipeline: `/interview` (Assumptions Register) → planner (2–3 plans)
  → council (4 perspective reviews + adversarial, ADR-0004) → user
  approval → quality + security gates → commit/PR.
- Discovery daemon queues new repos under `~/dev`; register with
  `/register-project`.

## Web mode (hosting)
Binds 127.0.0.1 by default. `AI_OS_WEB=1 AI_OS_TOKEN=<long-random>
npm run daemon` enables 0.0.0.0 with Bearer auth (refuses to start
without a token — the vault is personal memory). Preferred remote
access: Tailscale to your Mac; note the Web Speech API also requires a
secure context (localhost or HTTPS), so front any public deployment
with TLS.

## Voice roadmap (see docs/VOICE-RESEARCH.md)
Browser Web Speech today → Claude Code's built-in voice mode for agent
work → local whisper.cpp + wake word for the full Jarvis experience.
