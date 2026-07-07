// IDE / dev-tool detection for macOS: reports what's installed, and for
// missing tools offers the official download page (opens on confirm)
// + the fastest install command + first-run setup tips.
import fs from "node:fs";
import readline from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { execFileSync } from "node:child_process";

const TOOLS = [
  { id: "vscode", name: "Visual Studio Code", apps: ["/Applications/Visual Studio Code.app"],
    url: "https://code.visualstudio.com/download", brew: "brew install --cask visual-studio-code",
    tip: "After install: Cmd+Shift+P → 'Shell Command: Install code in PATH', then add the Claude Code extension." },
  { id: "xcode", name: "Xcode", apps: ["/Applications/Xcode.app"],
    url: "https://apps.apple.com/app/xcode/id497799835", brew: null,
    tip: "App Store install (~12GB). First run: accept license (sudo xcodebuild -license accept), then xcodebuild -downloadPlatform iOS for simulators." },
  { id: "webstorm", name: "WebStorm", apps: ["/Applications/WebStorm.app"],
    url: "https://www.jetbrains.com/webstorm/download/", brew: "brew install --cask webstorm",
    tip: "Prefer JetBrains Toolbox (brew install --cask jetbrains-toolbox) if you'll run more than one JetBrains IDE — it manages updates." },
  { id: "android-studio", name: "Android Studio", apps: ["/Applications/Android Studio.app"],
    url: "https://developer.android.com/studio", brew: "brew install --cask android-studio",
    tip: "First run wizard installs the SDK; pick the arm64 (Apple silicon) image for emulators." },
  { id: "iterm", name: "iTerm2", apps: ["/Applications/iTerm.app"],
    url: "https://iterm2.com/downloads.html", brew: "brew install --cask iterm2",
    tip: "Pairs with your tmux workflow; enable Shell Integration from the iTerm2 menu." },
];

const installed = (t) => t.apps.some(a => fs.existsSync(a));
const hasBrew = () => { try { execFileSync("brew", ["--version"], { stdio: "ignore" }); return true; } catch { return false; } };

export async function devtools({ interactive = true } = {}) {
  if (process.platform !== "darwin") { console.log("IDE detection is macOS-only; skipping."); return; }
  const missing = [];
  console.log("\nDev environment:");
  for (const t of TOOLS) {
    const has = installed(t);
    console.log(`  ${has ? "✓" : "✗"} ${t.name}`);
    if (!has) missing.push(t);
  }
  if (!missing.length) { console.log("  All set."); return; }
  const brew = hasBrew();
  if (!interactive || !stdin.isTTY) {
    console.log("\nMissing tool downloads:");
    for (const t of missing) console.log(`  ${t.name}: ${t.url}${t.brew && brew ? `  (or: ${t.brew})` : ""}`);
    return;
  }
  const rl = readline.createInterface({ input: stdin, output: stdout });
  for (const t of missing) {
    const a = (await rl.question(`\nSet up ${t.name}? [o]pen download page / ${t.brew && brew ? "[b]rew install / " : ""}[s]kip: `)).trim().toLowerCase();
    if (a === "o") { execFileSync("open", [t.url]); console.log(`  → opened ${t.url}`); console.log(`  tip: ${t.tip}`); }
    else if (a === "b" && t.brew && brew) {
      console.log(`  running: ${t.brew}`);
      try { execFileSync("brew", t.brew.split(" ").slice(1), { stdio: "inherit" }); console.log(`  tip: ${t.tip}`); }
      catch { console.log(`  brew failed — download instead: ${t.url}`); }
    }
  }
  rl.close();
}
