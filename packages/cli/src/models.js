// Model provider check for the login-based (no API key) setup:
// Claude Code (Claude subscription), Gemini CLI (Google account),
// Codex CLI (ChatGPT plan). Everything else runs locally.
import { execFileSync } from "node:child_process";
import fs from "node:fs"; import os from "node:os"; import path from "node:path";

const sh = (cmd, args) => { try { return execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore","pipe","ignore"], timeout: 8000 }).trim(); } catch { return null; } };
const which = (c) => !!sh("which", [c]);

const PROVIDERS = [
  { id: "claude", name: "Claude Code", cli: "claude",
    ver: () => sh("claude", ["--version"]),
    login: () => fs.existsSync(path.join(os.homedir(), ".claude", ".credentials.json")) || fs.existsSync(path.join(os.homedir(), ".claude.json")) ? "likely signed in" : "run: claude  (sign in with your Claude account)",
    install: "npm install -g @anthropic-ai/claude-code   # or: curl -fsSL https://claude.ai/install.sh | bash",
    role: "brain — all agents, planning, implementation, reviews" },
  { id: "gemini", name: "Gemini CLI", cli: "gemini",
    ver: () => sh("gemini", ["--version"]),
    login: () => fs.existsSync(path.join(os.homedir(), ".gemini")) ? "likely signed in" : "run: gemini  (sign in with Google account — free tier)",
    install: "npm install -g @google/gemini-cli",
    role: "escalation reviewer (different family, ADR-0004) + media tasks" },
  { id: "codex", name: "Codex CLI", cli: "codex",
    ver: () => sh("codex", ["--version"]),
    login: () => fs.existsSync(path.join(os.homedir(), ".codex")) ? "likely signed in" : "run: codex login  (sign in with your ChatGPT account)",
    install: "npm install -g @openai/codex",
    role: "alt coding opinion + escalation reviewer" },
];

export function modelsReport() {
  console.log("\nModel providers (subscription logins — no API keys needed):\n");
  for (const p of PROVIDERS) {
    if (which(p.cli)) {
      console.log(`✓ ${p.name.padEnd(12)} ${p.ver() ?? ""}\n    login: ${p.login()}\n    role:  ${p.role}`);
    } else {
      console.log(`✗ ${p.name.padEnd(12)} not installed\n    install: ${p.install}\n    then:    ${p.login()}\n    role:    ${p.role}`);
    }
  }
  console.log("\nAPI keys in ~/.paios/env/ are OPTIONAL overrides — leave empty to\nuse logins. Local-only components (daemon, vault, index, hooks) need\nneither.\n");
}
