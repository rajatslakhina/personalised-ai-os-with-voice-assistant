import { execFileSync } from "node:child_process";
import { writeTemplates } from "./envfiles.js";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const ASSETS = path.join(ROOT, "assets");
const HOME = os.homedir();
const CLAUDE = path.join(HOME, ".claude");
const CFG_DIR = path.join(HOME, ".paios");
const UP = path.join(ROOT, ".upstreams");
const ok = (m) => console.log(`  ✓ ${m}`);
const warn = (m) => console.log(`  ⚠ ${m}`);

const PINS = {  // ADR-0003 — replace "main" with commit SHAs after review
  ecc:     { url: "https://github.com/affaan-m/everything-claude-code", ref: "main" },
  gstack:  { url: "https://github.com/garrytan/gstack",                 ref: "main" },
  caveman: { url: "https://github.com/JuliusBrussee/caveman",           ref: "main" },
};

function clonePin(name) {
  const d = path.join(UP, name);
  fs.mkdirSync(UP, { recursive: true });
  const opt = { timeout: 180000, env: { ...process.env, GIT_TERMINAL_PROMPT: "0" }, stdio: ["ignore", "pipe", "pipe"] };
  process.stdout.write(`  cloning ${name} (${PINS[name].url}) … `);
  try {
    if (fs.existsSync(path.join(d, ".git"))) execFileSync("git", ["-C", d, "fetch", "-q", "--depth", "1", "origin", PINS[name].ref], opt);
    else execFileSync("git", ["clone", "-q", "--depth", "1", "--single-branch", "-b", PINS[name].ref, PINS[name].url, d], opt);
    console.log("done");
    const lic = fs.readdirSync(d).find(f => f.toUpperCase().startsWith("LICENSE"));
    lic ? console.log(`  license(${name}): ${fs.readFileSync(path.join(d, lic), "utf8").split("\n")[0]}`)
        : warn(`${name}: no LICENSE file — review before distribution`);
    return true;
  } catch (e) {
    console.log("FAILED");
    warn(`${name}: ${e.code === "ETIMEDOUT" ? "clone timed out (180s)" : "clone failed"} — skipping; re-run \`npm run setup\` later or use --skip-upstreams. Install continues.`);
    return false;
  }
}

function copyDir(src, dst) { fs.cpSync(src, dst, { recursive: true }); }

function copySkill(base, name) {
  const src = path.join(base, name);
  if (!fs.existsSync(src)) return warn(`${name} not found upstream — check pins`);
  const dst = path.join(CLAUDE, "skills", name);
  fs.rmSync(dst, { recursive: true, force: true });
  copyDir(src, dst); ok(name);
}

function foreignHookOwners(settings) {
  const mine = ["session-start.py", "stop-update-primer.py", "session-end.py"];
  const out = [];
  for (const ev of ["SessionStart", "Stop", "SessionEnd"])
    for (const hc of settings.hooks?.[ev] ?? [])
      for (const h of hc.hooks ?? [])
        if (h.command && !mine.some(m => h.command.includes(m))) out.push(`${ev}: ${h.command}`);
  return out;
}

export async function install({ components }, flags) {
  fs.mkdirSync(CFG_DIR, { recursive: true });
  fs.mkdirSync(path.join(CLAUDE, "hooks"), { recursive: true });

  // vault (core)
  const vault = process.env.OBSIDIAN_VAULT || path.join(HOME, "ObsidianVault");
  for (const d of ["identity", "projects", "decisions", "sessions", "changelog"])
    fs.mkdirSync(path.join(vault, d), { recursive: true });
  for (const f of ["projects/_template.md", "decisions/_adr-template.md", "identity/rajat.md"]) {
    const dst = path.join(vault, f);
    if (!fs.existsSync(dst)) fs.copyFileSync(path.join(ASSETS, "vault", f), dst);
  }
  ok(`vault at ${vault}`);

  // memory hooks (core) — ADR-0002 single-owner enforcement
  const settingsPath = path.join(CLAUDE, "settings.json");
  const settings = fs.existsSync(settingsPath) ? JSON.parse(fs.readFileSync(settingsPath, "utf8")) : {};
  const foreign = foreignHookOwners(settings);
  if (foreign.length && !flags.force)
    throw new Error(`Foreign lifecycle hooks detected (ADR-0002):\n${foreign.join("\n")}\nRemove/merge them, or re-run with --force.`);
  for (const f of fs.readdirSync(path.join(ASSETS, ".claude", "hooks")).filter(f => f.endsWith(".py")))
    fs.copyFileSync(path.join(ASSETS, ".claude", "hooks", f), path.join(CLAUDE, "hooks", f));
  settings.hooks ??= {};
  const want = {
    SessionStart: ["python3 ~/.claude/hooks/session-start.py", 10],
    Stop:         ["python3 ~/.claude/hooks/stop-update-primer.py", 5],
    SessionEnd:   ["python3 ~/.claude/hooks/session-end.py", 15],
  };
  for (const [ev, [command, timeout]] of Object.entries(want)) {
    const cmds = (settings.hooks[ev] ?? []).flatMap(hc => hc.hooks.map(h => h.command));
    if (!cmds.includes(command))
      (settings.hooks[ev] ??= []).push({ matcher: "", hooks: [{ type: "command", command, timeout }] });
  }
  fs.writeFileSync(settingsPath, JSON.stringify(settings, null, 2) + "\n");
  ok("memory hooks installed + settings merged");

  // upstream-backed components
  fs.mkdirSync(path.join(CLAUDE, "agents"), { recursive: true });
  fs.mkdirSync(path.join(CLAUDE, "commands"), { recursive: true });
  const needsUpstreams = ["council", "ecc-picks", "caveman"].some(c => components.includes(c));
  const cloned = {};
  if (needsUpstreams && !flags.skipUpstreams) for (const k of Object.keys(PINS)) cloned[k] = clonePin(k);
  fs.mkdirSync(path.join(CLAUDE, "skills"), { recursive: true });
  if (components.includes("ecc-picks") && !flags.skipUpstreams && cloned.ecc)
    ["plan", "tdd", "code-review", "security-scan", "e2e"].forEach(s => copySkill(path.join(UP, "ecc", "skills"), s));
  if (components.includes("council")) {
    if (!flags.skipUpstreams && cloned.gstack)
      ["plan-ceo-review", "plan-eng-review", "plan-design-review", "plan-devex-review", "spec", "qa", "ship", "retro"]
        .forEach(s => copySkill(path.join(UP, "gstack", "skills"), s));
    for (const a of fs.readdirSync(path.join(ASSETS, ".claude", "agents")))
      fs.copyFileSync(path.join(ASSETS, ".claude", "agents", a), path.join(CLAUDE, "agents", a));
  }
  if (components.includes("caveman") && !flags.skipUpstreams && cloned.caveman) {
    const cs = path.join(UP, "caveman");
    if (fs.existsSync(path.join(cs, "skills"))) fs.readdirSync(path.join(cs, "skills")).forEach(s => copySkill(path.join(cs, "skills"), s));
    else if (fs.existsSync(path.join(cs, "SKILL.md"))) { fs.mkdirSync(path.join(CLAUDE, "skills", "caveman"), { recursive: true }); fs.copyFileSync(path.join(cs, "SKILL.md"), path.join(CLAUDE, "skills", "caveman", "SKILL.md")); ok("caveman"); }
  }

  // custom skills, commands, CLAUDE.md — always
  copyDir(path.join(ASSETS, ".claude", "skills"), path.join(CLAUDE, "skills"));
  for (const c of fs.readdirSync(path.join(ASSETS, ".claude", "commands")))
    fs.copyFileSync(path.join(ASSETS, ".claude", "commands", c), path.join(CLAUDE, "commands", c));
  const cm = path.join(CLAUDE, "CLAUDE.md");
  const block = fs.readFileSync(path.join(ASSETS, ".claude", "CLAUDE.md"), "utf8");
  if (!fs.existsSync(cm)) fs.writeFileSync(cm, block);
  else if (!fs.readFileSync(cm, "utf8").includes("personalised-ai-os-with-voice-assistant")) fs.appendFileSync(cm, "\n\n<!-- personalised-ai-os-with-voice-assistant -->\n" + block);
  ok("custom skills, agents, commands, CLAUDE.md");

  // discovery (launchd, macOS only)
  if (components.includes("discovery") && process.platform === "darwin") {
    const plistSrc = fs.readFileSync(path.join(ASSETS, ".claude", "hooks", "com.paios.discovery.plist"), "utf8")
      .replaceAll("/Users/REPLACE_ME", HOME).replace(/<string>.*ObsidianVault<\/string>/, `<string>${vault}</string>`);
    const pl = path.join(HOME, "Library", "LaunchAgents", "com.paios.discovery.plist");
    fs.mkdirSync(path.dirname(pl), { recursive: true });
    fs.writeFileSync(pl, plistSrc);
    try { execFileSync("launchctl", ["unload", pl], { stdio: "ignore" }); } catch {}
    execFileSync("launchctl", ["load", pl]); ok("discovery daemon loaded (30-min scan)");
  } else if (components.includes("discovery")) warn("discovery: not macOS — use cron for hooks/project-discovery.py");

  const cfgPath = path.join(CFG_DIR, "config.json");
  let prev = {}; try { prev = JSON.parse(fs.readFileSync(cfgPath, "utf8")); } catch {}
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
  fs.writeFileSync(cfgPath, JSON.stringify({
    ...prev,                     // re-install must never lose onboarding data
    version: pkg.version, vault, components,
    port: prev.port ?? 4747, webMode: prev.webMode ?? false,
    installedAt: prev.installedAt ?? new Date().toISOString(),
  }, null, 2));
  ok(`config written → ${path.join(CFG_DIR, "config.json")}`);
  const made = writeTemplates();
  ok(`env templates ${made.length ? "created" : "verified"} in ~/.paios/env/ (chmod 600)`);
  console.log("\nNext steps:\n  1. npx personalised-ai-os-with-voice-assistant onboard   ← interview: you, projects, ways of working\n  2. npx personalised-ai-os-with-voice-assistant passwd    ← dashboard login password\n  3. edit ~/.paios/env/*.env  ← API keys per provider");
  if (components.includes("dashboard")) console.log("\nStart the daemon:  npm run daemon   →  http://localhost:4747");
  if (components.includes("ruflo-plugins")) console.log("Ruflo plugins (review first):  npx ruflo plugins add cost-tracker security-audit");
}
