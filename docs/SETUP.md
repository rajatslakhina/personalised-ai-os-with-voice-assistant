# Setup guide

## 0. Prerequisites
macOS (Apple Silicon recommended) · Node ≥ 20 (nvm ok) · python3 · git
· Obsidian (optional but recommended — the vault is plain Markdown
either way) · a Chromium-based browser for voice (Web Speech API).

## 1. Install — fastest path (one command)
```bash
git clone <your-repo>/personalised-ai-os-with-voice-assistant && cd personalised-ai-os-with-voice-assistant
./bootstrap.sh
```
Bootstrap checks all three prerequisites and **offers to install any
that are missing** (Xcode CLT for git/python3; Node 20 via nvm,
user-local, no sudo — asks before each), then runs install →
onboarding interview → dashboard password → doctor → offers to start
the daemon. A bare Mac with only Claude CLI goes from clone to
working assistant in one sitting; the only typing is your answers.

Manual path (prerequisites already present):
```bash
npm run setup                 # wizard: [r]ecommended or [c]ustom
npm run doctor                # 6 checks must pass; failures print fixes
```
The custom path asks per component; memory hooks + vault are core and
always installed. The installer is idempotent — re-run any time. It
refuses to double-register lifecycle hooks if another tool owns them
(ADR-0002); resolve, or `--force` if you know what you're doing.

## 2. Onboarding interview (tell it everything once)
```bash
npx personalised-ai-os-with-voice-assistant onboard       # or: cat answers.txt | npx personalised-ai-os-with-voice-assistant onboard
```
Asks about: **you** (name, role, stacks, style) → **ways of working**
(git strategy, quality gates, standing best practices → written as
ADR-0100, which every session obeys) → **projects**, looping until
done: name, path (created if missing), tech stack, git WoW, CI,
linked projects and how they connect. Detection runs first (stack from
manifests, CI from workflow files, current branch) and every detected
value is asked back for confirmation — never silently assumed.

**Existing AI configs:** if a project already has `CLAUDE.md`,
`.claude/`, `.cursorrules`, `AGENTS.md`, etc., onboarding records them
as *authoritative* in the project's vault note. personalised-ai-os-with-voice-assistant follows
them; it never edits or merges them.

## 2a. Stack → project CLAUDE.md (automatic)
Name a stack during onboarding ("swift, swiftui" / "typescript" /
"python" / "kotlin" / "go") and each new project gets a generated
`CLAUDE.md`: a hard **definition of production-ready** exit gate (build
+ tests + lint outputs pasted, failure-path tests, no swallowed errors,
no TODO/secrets in diffs), your team gates from the interview, minimal-
rework working rules (/interview-first, assumptions before code,
surgical diffs, verify-loops), and stack-specific rules with the exact
build/test/lint commands. Deliberately short — high-signal context
beats long context. Projects with an existing agent config are **augmented, not replaced**:
our rules go to `.claude/paios-standards.md` and their `CLAUDE.md` gets
one marked, reversible import line. Precedence is explicit — the
project's own rules win on conflict; paios adds gates only where the
config is silent. Idempotent; delete the marked block to opt out.
Regenerate/refresh: `npx paios stackmd <name>`.

## 2b. IDE setup (per project, automatic)
Onboarding ends with an IDE check: each project's stack maps to the
IDE it actually needs (swift → Xcode; ts/node → VS Code, WebStorm
optional; android → Android Studio; python → VS Code/PyCharm; .NET →
Rider or VS Code + C# Dev Kit — Visual Studio for Mac is discontinued).
Installed apps are detected; anything missing prints its download page,
the `brew install --cask` one-liner, and a first-run setup note.
Re-run any time: `npx paios ide`.

## 3. Credentials — login-first (no API keys needed)
```bash
npx paios models     # detects Claude Code / Gemini CLI / Codex CLI,
                     # shows install + sign-in steps for anything missing
```
Default mode uses your subscriptions: **Claude** login powers Claude
Code (the brain), **Google** login powers Gemini CLI (escalation
reviews, media), **ChatGPT** login powers Codex CLI (alt coding
opinion). Everything else — daemon, vault, index, hooks, dashboard —
runs locally and needs no account at all. Routing lives in
`router/model-routing.yaml` (mode: cli).

API keys are an optional override (headless/CI use):
```bash
npx paios env        # creates ~/.paios/env/*.env (600)
```
One file per platform: `anthropic.env`, `openai.env`, `gemini.env`,
`atlassian.env` (Jira/Confluence email + API token + base URL),
`github.env`, `slack.env`, `google.env`. Fill only what you use; env
files override `integrations.json`. Never commit them (dir is
git-ignored). Keychain migration is on the roadmap.

**Login instead of tokens (GitHub):**
```bash
npm run login:github          # device flow: open URL, type code, done
```
(One-time: create an OAuth app at github.com/settings/developers with
Device Flow enabled, put its client id in `github.env`.)

**Gmail:** connect through Claude's Gmail MCP connector — the daemon
never stores Google credentials.

## 4. Dashboard auth
```bash
npx personalised-ai-os-with-voice-assistant passwd        # set dashboard password (scrypt-hashed)
npm run daemon                # http://localhost:4747
```
- **Localhost:** open by default; require login with
  `AI_OS_REQUIRE_LOGIN=1`.
- **Web mode:** `AI_OS_WEB=1` — requires a password **or**
  `AI_OS_TOKEN`; refuses to start with neither. Cookie is
  HttpOnly + SameSite=Strict (+Secure on web). Put TLS in front
  (voice needs a secure context). Preferred remote path: Tailscale.

## 5. Daily use
Orb or Space = talk; text box = type. `add task …`, `search …`,
`status`; anything else lands in the vault inbox and is injected into
your next Claude Code session. New repos in `~/dev` are auto-detected
within 30 min → `/register-project`. Record durable choices with
`/decision`; run `/self-improve` weekly.

## Dev environment (IDEs)
```bash
npx paios devtools     # or answered inside ./bootstrap.sh
```
Detects VS Code, Xcode, WebStorm, Android Studio, iTerm2 on the Mac.
For anything missing: **[o]** opens the official download page,
**[b]** installs via Homebrew cask where available (Xcode is App
Store-only), and each install prints a first-run tip (code-in-PATH for
VS Code, license + simulator download for Xcode, JetBrains Toolbox
suggestion for WebStorm, arm64 emulator image for Android Studio).
`--report` prints links without prompting.

## Troubleshooting
`npm run doctor` first. Hook conflicts → ADR-0002 note above. Voice
"not supported" → use Chrome/Edge/Arc, or the text box. Index stale →
`npm run sync`. Login loop → re-set password; sessions are in-memory,
daemon restarts require re-login.
