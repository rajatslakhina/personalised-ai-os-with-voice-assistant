// Integration adapters. Config in ~/.paios/integrations.json:
// { "github": {"token":"ghp_…"}, "slack": {"botToken":"xoxb-…","channel":"#dev"},
//   "gmail": {"note":"via Claude MCP connector / OAuth — see README"} }
// SECURITY: this file holds secrets — chmod 600, never commit, prefer
// macOS Keychain via `security find-generic-password` wrapper later.
import { readJSON } from "./store.js";
import { loadEnv } from "../../cli/src/envfiles.js";
const cfg = () => {
  const j = readJSON("integrations.json", {});
  const gh = loadEnv("github.env"), sl = loadEnv("slack.env");
  if (gh.GITHUB_TOKEN) (j.github ??= {}).token = gh.GITHUB_TOKEN;
  if (gh.GITHUB_CLIENT_ID) (j.github ??= {}).clientId = gh.GITHUB_CLIENT_ID;
  if (sl.SLACK_BOT_TOKEN) (j.slack ??= {}).botToken = sl.SLACK_BOT_TOKEN;
  return j;
};
const hit = (url, opt) => fetch(url, opt).then(async r => ({ status: r.status, body: (await r.json().catch(() => ({}))) }));

export function statuses() {
  const c = cfg();
  return {
    github: { configured: !!c.github?.token },
    slack:  { configured: !!c.slack?.botToken },
    gmail:  { configured: !!c.gmail?.connected, note: "connect through Claude's Gmail MCP connector or Google OAuth — see README" },
  };
}
export async function test(name) {
  const c = cfg();
  if (name === "github") {
    if (!c.github?.token) return { ok: false, fix: "add github.token (PAT, repo+read:user scopes) to ~/.paios/integrations.json" };
    const r = await hit("https://api.github.com/user", { headers: { authorization: `Bearer ${c.github.token}`, "user-agent": "personalised-ai-os-with-voice-assistant" } });
    return { ok: r.status === 200, login: r.body.login ?? null, status: r.status };
  }
  if (name === "slack") {
    if (!c.slack?.botToken) return { ok: false, fix: "add slack.botToken (xoxb-, chat:write scope) to ~/.paios/integrations.json" };
    const r = await hit("https://slack.com/api/auth.test", { method: "POST", headers: { authorization: `Bearer ${c.slack.botToken}` } });
    return { ok: !!r.body.ok, team: r.body.team ?? null };
  }
  if (name === "gmail")
    return { ok: false, note: "Gmail needs OAuth; simplest path is Claude's Gmail MCP connector (already in your Claude setup) or a Google Cloud OAuth client — see README §Integrations." };
  return { ok: false, error: "unknown integration" };
}
export async function githubNotifications() {
  const c = cfg(); if (!c.github?.token) return [];
  const r = await hit("https://api.github.com/notifications?per_page=10", { headers: { authorization: `Bearer ${c.github.token}`, "user-agent": "personalised-ai-os-with-voice-assistant" } });
  return Array.isArray(r.body) ? r.body.map(n => `${n.repository?.full_name}: ${n.subject?.title}`) : [];
}
