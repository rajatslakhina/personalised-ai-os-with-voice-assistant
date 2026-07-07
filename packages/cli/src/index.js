#!/usr/bin/env node
import { runWizard } from "./wizard.js";
import { install } from "./installer.js";
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { execFileSync } from "node:child_process";

const [cmd = "init", ...rest] = process.argv.slice(2);
const flags = {
  recommended: rest.includes("--recommended"),
  yes: rest.includes("--yes"),
  force: rest.includes("--force"),
  skipUpstreams: rest.includes("--skip-upstreams"),
};

if (cmd === "init") {
  const plan = await runWizard(flags);
  console.log(`\nMode: ${plan.mode}\nComponents: ${plan.components.join(", ")}\n`);
  await install(plan, flags);
  console.log("\nDone. Run `npm run doctor` to verify.");
} else if (cmd === "doctor") {
  const checks = [
    ["node ≥22 (Claude Code requirement)", () => Number(process.versions.node.split(".")[0]) >= 22, "nvm install 22 && nvm alias default 22"],
    ["python3", () => { execFileSync("python3", ["--version"]); return true; }, "xcode-select --install (or ./bootstrap.sh)"],
    ["git", () => { execFileSync("git", ["--version"]); return true; }, "xcode-select --install (or ./bootstrap.sh)"],
    ["config.json", () => fs.existsSync(path.join(os.homedir(), ".paios", "config.json")), "run: npm run setup"],
    ["hooks installed", () => fs.existsSync(path.join(os.homedir(), ".claude", "hooks", "session-end.py")), "run: npm run setup"],
    ["vault reachable", () => {
      const cfg = JSON.parse(fs.readFileSync(path.join(os.homedir(), ".paios", "config.json"), "utf8"));
      return fs.existsSync(cfg.vault);
    }, "run: npm run setup (sets vault path)"],
  ];
  let fail = 0;
  for (const [name, fn, fix] of checks) {
    let pass = false; try { pass = fn(); } catch {}
    console.log(`${pass ? "✓" : "✗"} ${name}${!pass && fix ? `   → ${fix}` : ""}`); if (!pass) fail++;
  }
  process.exit(fail ? 1 : 0);
} else if (cmd === "passwd") {
  const rl = (await import("node:readline/promises")).createInterface({ input: process.stdin, output: process.stdout });
  const pw = await rl.question("New dashboard password: "); rl.close();
  if (pw.length < 8) { console.error("Use ≥8 characters."); process.exit(1); }
  (await import("../../daemon/src/auth.js")).setPassword(pw);
  console.log("Password set. Login page: http://localhost:4747/login");
} else if (cmd === "onboard") {
  const cfg = JSON.parse(fs.readFileSync(path.join(os.homedir(), ".paios", "config.json"), "utf8"));
  await (await import("./onboard.js")).onboard(cfg.vault);
} else if (cmd === "env") {
  const made = (await import("./envfiles.js")).writeTemplates();
  console.log(made.length ? `Created env templates: ${made.join(", ")}` : "All env files already present.");
  console.log("Edit them in ~/.paios/env/ (they are chmod 600, git-ignored).");
} else if (cmd === "devtools") {
  await (await import("./devtools.js")).devtools({ interactive: !rest.includes("--report") });
} else if (cmd === "models") {
  (await import("./models.js")).modelsReport();
} else if (cmd === "stackmd") {
  const cfg = JSON.parse(fs.readFileSync(path.join(os.homedir(), ".paios", "config.json"), "utf8"));
  const note = path.join(cfg.vault, "projects", (rest[0] ?? "") + ".md");
  if (!fs.existsSync(note)) { console.error("Usage: paios stackmd <project-name-in-vault>"); process.exit(1); }
  const t = fs.readFileSync(note, "utf8");
  const ppath = t.match(/^path:\s*(.*)$/m)?.[1]?.trim();
  const stack = t.match(/^stack:\s*\[(.*)\]/m)?.[1] ?? "";
  const r = (await import("./stackmd.js")).generateStackMd(ppath, rest[0], stack);
  console.log(r.written ? `✓ ${r.path} (template: ${r.stacks.join("+") || "generic"})` : r.reason);
} else if (cmd === "models") {
  (await import("./models.js")).modelsReport();
} else if (cmd === "ide") {
  const cfg = JSON.parse(fs.readFileSync(path.join(os.homedir(), ".paios", "config.json"), "utf8"));
  (await import("./ide.js")).adviseIDEs(cfg.vault);
} else if (cmd === "login" && rest[0] === "github") {
  await (await import("./github-login.js")).githubDeviceLogin();
} else {
  console.log("Usage: personalised-ai-os-with-voice-assistant <init|onboard|env|passwd|login github|devtools|doctor> [--recommended --yes --force --skip-upstreams]");
}
