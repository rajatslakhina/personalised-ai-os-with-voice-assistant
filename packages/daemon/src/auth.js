// Dashboard auth: password login (scrypt) → HttpOnly session cookie,
// alongside Bearer token. Localhost: open by default, lock with
// AI_OS_REQUIRE_LOGIN=1. Web mode: login or token REQUIRED.
import crypto from "node:crypto";
import { readJSON, writeJSON } from "./store.js";

const sessions = new Map(); // sid → expiry (in-memory; daemon restart = re-login)
const TTL = 12 * 3600 * 1000;

export function setPassword(pw) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(pw, salt, 64).toString("hex");
  const cfg = readJSON("config.json", {});
  cfg.auth = { salt, hash };
  writeJSON("config.json", cfg);
}
export function verifyPassword(pw) {
  const a = readJSON("config.json", {}).auth;
  if (!a) return false;
  const h = crypto.scryptSync(pw, a.salt, 64);
  return crypto.timingSafeEqual(h, Buffer.from(a.hash, "hex"));
}
export const hasPassword = () => !!readJSON("config.json", {}).auth;
export function newSession() {
  const sid = crypto.randomBytes(24).toString("hex");
  sessions.set(sid, Date.now() + TTL);
  return sid;
}
export function validSession(cookieHeader = "") {
  const sid = cookieHeader.match(/aios=([a-f0-9]+)/)?.[1];
  if (!sid) return false;
  const exp = sessions.get(sid);
  if (!exp || exp < Date.now()) { sessions.delete(sid); return false; }
  return true;
}
export const LOGIN_PAGE = `<!doctype html><meta charset="utf-8"><title>personalised-ai-os-with-voice-assistant — sign in</title>
<body style="font-family:'Space Grotesk',system-ui;background:#0A1220;color:#E8EEF9;display:grid;place-items:center;height:100vh;margin:0">
<form method="post" action="/login" style="background:#101B2E;border:1px solid #1D2B45;border-radius:16px;padding:28px;width:300px">
<h2 style="margin:0 0 4px;color:#2F6FDB">personalised-ai-os-with-voice-assistant</h2>
<p style="margin:0 0 16px;color:#7E8DA8;font-size:13px">Sign in to the command center</p>
<input name="password" type="password" placeholder="Password" autofocus
 style="width:100%;box-sizing:border-box;padding:10px;border-radius:10px;border:1px solid #1D2B45;background:#0D1626;color:#E8EEF9">
<button style="width:100%;margin-top:12px;padding:10px;border:none;border-radius:10px;background:#2F6FDB;color:#fff;font-weight:600;cursor:pointer">Sign in</button>
<p style="color:#7E8DA8;font-size:12px;margin-bottom:0">Set/reset: <code>npx personalised-ai-os-with-voice-assistant passwd</code></p>
</form>`;
