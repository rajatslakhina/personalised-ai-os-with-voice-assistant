#!/usr/bin/env node
// Localhost daemon: dashboard + tasks + search + integrations + voice
// command inbox. Zero-dep (node:http). Web mode requires AI_OS_TOKEN.
import http from "node:http"; import zlib from "node:zlib"; import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildIndex, search } from "../../memory-bridge/src/sync.js";
import { Tasks, readJSON, writeJSON } from "./store.js";
import * as intg from "./integrations.js";
import * as auth from "./auth.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const CFG = readJSON("config.json", { port: 4747, vault: path.join(os.homedir(), "ObsidianVault") });
const PORT = process.env.PORT || CFG.port || 4747;
const WEB = process.env.AI_OS_WEB === "1" || CFG.webMode;
const TOKEN = process.env.AI_OS_TOKEN || "";
const REQUIRE_LOGIN = process.env.AI_OS_REQUIRE_LOGIN === "1" || WEB;
if (WEB && !TOKEN && !auth.hasPassword()) {
  console.error("Web mode needs auth: set AI_OS_TOKEN or a password (npx personalised-ai-os-with-voice-assistant passwd)."); process.exit(1); }

let gzipOk = false;
const send = (res, code, type, body) => {
  const buf = Buffer.isBuffer(body) ? body : Buffer.from(body);
  if (gzipOk && buf.length > 1024) {
    res.writeHead(code, { "content-type": type, "content-encoding": "gzip" });
    return res.end(zlib.gzipSync(buf));
  }
  res.writeHead(code, { "content-type": type }); res.end(buf);
};
const json = (res, code, body) => send(res, code, "application/json", JSON.stringify(body));
const readBody = (req) => new Promise((resolve, reject) => {
  let b = ""; let n = 0; let over = false;
  req.on("data", c => { n += c.length; if (n > 262144) { if (!over) { over = true; reject(Object.assign(new Error("body too large"), { code: 413 })); } } else b += c; });
  req.on("end", () => { try { resolve(b ? JSON.parse(b) : {}); } catch { reject(Object.assign(new Error("invalid JSON"), { code: 400 })); } });
});
const authed = (req) =>
  !REQUIRE_LOGIN ||
  (TOKEN && req.headers.authorization === `Bearer ${TOKEN}`) ||
  auth.validSession(req.headers.cookie);

function handleCommand(text) {
  // Unmatched commands land in the vault inbox — the SessionStart hook
  // and /register-project pick them up; Claude Code is the brain, the
  // daemon is deliberately dumb (single writer principle, ADR-0006).
  const inbox = path.join(CFG.vault, "changelog", "inbox.md");
  fs.appendFileSync(inbox, `\n- [ ] ${new Date().toISOString()} — ${text}\n`);
  return { reply: "Noted. I've queued it for the next session — it won't get lost." };
}

const server = http.createServer(async (req, res) => {
  try {
    gzipOk = /\bgzip\b/.test(req.headers["accept-encoding"] ?? "");
    const url = new URL(req.url, "http://x");
    const p = url.pathname, m = req.method;
    if (p === "/login" && m === "GET") { res.writeHead(200, { "content-type": "text/html" }); return res.end(auth.LOGIN_PAGE); }
    if (p === "/login" && m === "POST") {
      const ip = req.socket.remoteAddress ?? "?";
      global.__attempts ??= new Map();
      const a = global.__attempts.get(ip) ?? { n: 0, t: Date.now() };
      if (Date.now() - a.t > 300000) { a.n = 0; a.t = Date.now(); }
      if (a.n >= 5) return json(res, 429, { error: "too many attempts — wait 5 minutes" });
      const raw = await new Promise(r => { let b = ""; req.on("data", c => b += c); req.on("end", () => r(b)); });
      const pw = decodeURIComponent((raw.match(/password=([^&]*)/)?.[1] ?? "").replace(/\+/g, " "));
      if (auth.verifyPassword(pw)) {
        global.__attempts.delete(ip);
        res.writeHead(302, { "set-cookie": `aios=${auth.newSession()}; HttpOnly; Path=/; SameSite=Strict${WEB ? "; Secure" : ""}`, location: "/" });
        return res.end();
      }
      a.n++; global.__attempts.set(ip, a);
      res.writeHead(302, { location: "/login" }); return res.end();
    }
    if (!authed(req)) {
      if (p === "/" || !p.startsWith("/api")) { res.writeHead(302, { location: "/login" }); return res.end(); }
      return json(res, 401, { error: "unauthorized — login at /login or send Bearer token" });
    }
    if (p === "/") return send(res, 200, "text/html", fs.readFileSync(path.join(ROOT, "assets", "dashboard", "index.html")));
    if (p === "/api/health") return json(res, 200, { ok: true, version: "0.5.0", vault: CFG.vault, assistantName: CFG.assistantName || "Friday", userName: CFG.userName || "" });
    if (p === "/api/reindex" && m === "POST") return json(res, 200, buildIndex(CFG.vault));
    if (p === "/api/search") return json(res, 200, search(url.searchParams.get("q") ?? ""));
    if (p === "/api/sessions") { const d = path.join(CFG.vault, "sessions"); return json(res, 200, fs.existsSync(d) ? fs.readdirSync(d).sort().reverse().slice(0, 20) : []); }
    if (p === "/api/pending-projects") { const f = path.join(os.homedir(), ".claude", "pending-projects.json"); return json(res, 200, fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : []); }
    if (p === "/api/costs") return json(res, 200, readJSON("costs.json", { note: "populate via ruflo cost-tracker plugin or your own logger", total: 0 }));
    if (p === "/api/tasks" && m === "GET") return json(res, 200, Tasks.all());
    if (p === "/api/tasks" && m === "POST") { Tasks.add((await readBody(req)).title); return json(res, 201, Tasks.all()); }
    let x;
    if ((x = p.match(/^\/api\/tasks\/(\w+)\/advance$/)) && m === "POST") { Tasks.advance(x[1]); return json(res, 200, {}); }
    if ((x = p.match(/^\/api\/tasks\/(\w+)\/subtasks$/)) && m === "POST") { Tasks.addSub(x[1], (await readBody(req)).title); return json(res, 200, {}); }
    if ((x = p.match(/^\/api\/tasks\/(\w+)\/subtasks\/(\d+)\/toggle$/)) && m === "POST") { Tasks.toggleSub(x[1], Number(x[2])); return json(res, 200, {}); }
    if ((x = p.match(/^\/api\/tasks\/(\w+)$/)) && m === "DELETE") { Tasks.del(x[1]); return json(res, 200, {}); }
    if (p === "/api/integrations" && m === "GET") return json(res, 200, intg.statuses());
    if ((x = p.match(/^\/api\/integrations\/(\w+)\/test$/)) && m === "POST") return json(res, 200, await intg.test(x[1]));
    if (p === "/api/github/notifications") return json(res, 200, await intg.githubNotifications());
    if (p === "/api/command" && m === "POST") return json(res, 200, handleCommand((await readBody(req)).text ?? ""));
    json(res, 404, { error: "not found" });
  } catch (e) { json(res, e.code === 400 || e.code === 413 ? e.code : 500, { error: String(e.message ?? e) }); }
});
server.listen(PORT, WEB ? "0.0.0.0" : "127.0.0.1", () =>
  console.log(`personalised-ai-os-with-voice-assistant daemon on ${WEB ? "0.0.0.0" : "127.0.0.1"}:${PORT}${WEB ? " (web, token auth)" : " (localhost only)"}`));
