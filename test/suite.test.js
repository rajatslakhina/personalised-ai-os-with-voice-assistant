// Release gate test suite — node:test, zero deps. Runs against a
// sandbox HOME so it never touches real state.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { execFileSync, spawn } from "node:child_process";

const ROOT = path.resolve(import.meta.dirname, "..");
const HOME = fs.mkdtempSync(path.join(os.tmpdir(), "paios-test-"));
const env = { ...process.env, HOME };
const cli = (args, input) => execFileSync("node", [path.join(ROOT, "packages/cli/src/index.js"), ...args],
  { env, input, encoding: "utf8" });
const PORT = 4949;
let daemon;
const api = (p, opt = {}) => fetch(`http://127.0.0.1:${PORT}${p}`, opt);

before(async () => {
  // Child processes get HOME via `env`, but modules imported *into this process*
  // read `os.homedir()`, which follows this process's own $HOME. Without this the
  // suite wrote to the real ~/.paios — the opposite of what the header claims.
  process.env.HOME = HOME;
  cli(["init", "--recommended", "--yes", "--skip-upstreams"]);
  cli(["onboard"], "Test User\nDev\nswift, typescript\nstyle\ngoals\nEdith\ntrunk\ngates\npractices\nProjA\n" + path.join(HOME, "dev/proja") + "\nswift\n\n\n\n\n\n");
  daemon = spawn("node", [path.join(ROOT, "packages/daemon/src/server.js")], { env: { ...env, PORT: String(PORT) } });
  await new Promise(r => setTimeout(r, 900));
});
after(() => daemon?.kill());

test("install: config, hooks, env templates, perms", () => {
  assert.ok(fs.existsSync(path.join(HOME, ".paios/config.json")));
  assert.ok(fs.existsSync(path.join(HOME, ".claude/hooks/session-end.py")));
  const mode = fs.statSync(path.join(HOME, ".paios/env/anthropic.env")).mode & 0o777;
  assert.equal(mode, 0o600);
});
test("install: idempotent (no duplicate hooks)", () => {
  cli(["init", "--recommended", "--yes", "--skip-upstreams"]);
  const s = JSON.parse(fs.readFileSync(path.join(HOME, ".claude/settings.json"), "utf8"));
  assert.equal(s.hooks.SessionStart.length, 1);
});
test("onboard: identity, assistant name, project note + generated CLAUDE.md", () => {
  assert.match(fs.readFileSync(path.join(HOME, "ObsidianVault/identity/rajat.md"), "utf8"), /Edith/);
  assert.equal(JSON.parse(fs.readFileSync(path.join(HOME, ".paios/config.json"), "utf8")).assistantName, "Edith");
  assert.match(fs.readFileSync(path.join(HOME, "ObsidianVault/projects/proja.md"), "utf8"), /stack: \[swift\]/);
  assert.match(fs.readFileSync(path.join(HOME, "dev/proja/CLAUDE.md"), "utf8"), /production-ready/);
});
test("stackmd: augments (not replaces) existing config, idempotent", async () => {
  const proj = path.join(HOME, "dev/legacy"); fs.mkdirSync(proj, { recursive: true });
  fs.writeFileSync(path.join(proj, "CLAUDE.md"), "# theirs\nrule1\n");
  const { generateStackMd } = await import(path.join(ROOT, "packages/cli/src/stackmd.js"));
  assert.equal(generateStackMd(proj, "legacy", "typescript").mode, "augmented");
  assert.equal(generateStackMd(proj, "legacy", "typescript").mode, "refreshed");
  const body = fs.readFileSync(path.join(proj, "CLAUDE.md"), "utf8");
  assert.match(body, /^# theirs\nrule1/);
  assert.equal(body.split("paios:begin").length, 2);
});
test("index: incremental + search", async () => {
  const { buildIndex, search } = await import(path.join(ROOT, "packages/memory-bridge/src/sync.js"));
  const vault = path.join(HOME, "ObsidianVault");
  const full = buildIndex(vault, { full: true });
  assert.ok(full.notes >= 3);
  const inc = buildIndex(vault);
  assert.equal(inc.indexed, 0);
  assert.ok(search("swift").length >= 1);
});
test("api: health + tasks lifecycle", async () => {
  assert.equal((await (await api("/api/health")).json()).ok, true);
  let r = await api("/api/tasks", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ title: "t1" }) });
  assert.equal(r.status, 201);
  const t = (await (await api("/api/tasks")).json())[0];
  await api(`/api/tasks/${t.id}/advance`, { method: "POST" });
  await api(`/api/tasks/${t.id}/subtasks`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ title: "s1" }) });
  const t2 = (await (await api("/api/tasks")).json())[0];
  assert.equal(t2.status, "ongoing"); assert.equal(t2.subtasks.length, 1);
});
test("api: rejects malformed JSON with 400, oversize with 413, bad title 400", async () => {
  assert.equal((await api("/api/tasks", { method: "POST", body: "{nope" })).status, 400);
  assert.equal((await api("/api/tasks", { method: "POST", body: JSON.stringify({ title: "" }) })).status, 400);
  assert.equal((await api("/api/tasks", { method: "POST", body: "x".repeat(300000) })).status, 413);
});
test("api: command lands in vault inbox", async () => {
  await api("/api/command", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: "do the thing" }) });
  assert.match(fs.readFileSync(path.join(HOME, "ObsidianVault/changelog/inbox.md"), "utf8"), /do the thing/);
});
test("auth: scrypt verify + reject", async () => {
  const auth = await import(path.join(ROOT, "packages/daemon/src/auth.js"));
  auth.setPassword("correct horse battery");
  assert.equal(auth.verifyPassword("correct horse battery"), true);
  assert.equal(auth.verifyPassword("wrong"), false);
});
test("hooks: compile + session-start yields valid hook JSON", () => {
  execFileSync("python3", ["-m", "py_compile",
    ...fs.readdirSync(path.join(ROOT, "assets/.claude/hooks")).filter(f => f.endsWith(".py")).map(f => path.join(ROOT, "assets/.claude/hooks", f))]);
  const out = execFileSync("python3", [path.join(ROOT, "assets/.claude/hooks/session-start.py")],
    { input: JSON.stringify({ cwd: HOME }), env, encoding: "utf8" });
  assert.ok(JSON.parse(out).hookSpecificOutput.hookEventName === "SessionStart");
});
