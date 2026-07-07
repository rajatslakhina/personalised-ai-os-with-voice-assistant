// Per-provider env files in ~/.paios/env/ (chmod 600).
// Zero-dep dotenv: KEY=value lines, # comments.
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
export const ENV_DIR = path.join(os.homedir(), ".paios", "env");

export const TEMPLATES = {
  "anthropic.env": ["# Claude API — console.anthropic.com", "ANTHROPIC_API_KEY=", "ANTHROPIC_BASE_URL=https://api.anthropic.com"],
  "openai.env":    ["# OpenAI / Codex", "OPENAI_API_KEY=", "OPENAI_BASE_URL=https://api.openai.com/v1"],
  "gemini.env":    ["# Google Gemini (media generation route)", "GEMINI_API_KEY=", "GEMINI_BASE_URL=https://generativelanguage.googleapis.com"],
  "atlassian.env": ["# Jira / Confluence", "ATLASSIAN_EMAIL=", "ATLASSIAN_API_TOKEN=", "ATLASSIAN_BASE_URL=https://yourorg.atlassian.net"],
  "github.env":    ["# Either a PAT *or* device-flow login (npm run login:github)", "GITHUB_TOKEN=", "GITHUB_CLIENT_ID=  # OAuth app client id for device login"],
  "slack.env":     ["# Slack bot (chat:write)", "SLACK_BOT_TOKEN=", "SLACK_DEFAULT_CHANNEL=#dev"],
  "google.env":    ["# Gmail — prefer Claude's Gmail MCP connector; OAuth client optional", "GOOGLE_OAUTH_CLIENT_ID=", "GOOGLE_OAUTH_CLIENT_SECRET="],
};

export function writeTemplates() {
  fs.mkdirSync(ENV_DIR, { recursive: true });
  const made = [];
  for (const [name, lines] of Object.entries(TEMPLATES)) {
    const p = path.join(ENV_DIR, name);
    if (!fs.existsSync(p)) { fs.writeFileSync(p, lines.join("\n") + "\n", { mode: 0o600 }); made.push(name); }
    else fs.chmodSync(p, 0o600);
  }
  const gi = path.join(ENV_DIR, ".gitignore");
  if (!fs.existsSync(gi)) fs.writeFileSync(gi, "*\n");
  return made;
}

export function loadEnv(name) {
  const p = path.join(ENV_DIR, name);
  const out = {};
  if (!fs.existsSync(p)) return out;
  for (const line of fs.readFileSync(p, "utf8").split("\n")) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) out[m[1]] = m[2].split(" #")[0].trim();
  }
  return out;
}
export const loadAllEnv = () => Object.fromEntries(Object.keys(TEMPLATES).map(n => [n.replace(".env", ""), loadEnv(n)]));
