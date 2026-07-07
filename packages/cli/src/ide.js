// IDE advisor: per-project stack → required IDE → detect installed →
// download page + fastest setup path. `paios ide` or auto after onboard.
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { execFileSync } from "node:child_process";

const IDES = {
  xcode:   { name: "Xcode", apps: ["Xcode.app"], url: "https://apps.apple.com/app/xcode/id497799835",
             note: "App Store (or `xcodes` CLI for versions). Needed for iOS build/run/profiling; keep VS Code + Claude Code as the editing layer." },
  vscode:  { name: "VS Code", apps: ["Visual Studio Code.app"], cask: "visual-studio-code",
             url: "https://code.visualstudio.com/download", cli: "code",
             note: "Primary editor for Claude Code workflows. After install: ⌘⇧P → 'Shell Command: Install code in PATH'." },
  webstorm:{ name: "WebStorm", apps: ["WebStorm.app"], cask: "webstorm",
             url: "https://www.jetbrains.com/webstorm/download/",
             note: "Heavier JS/TS IDE; use when you want deep refactoring beyond VS Code." },
  android: { name: "Android Studio", apps: ["Android Studio.app"], cask: "android-studio",
             url: "https://developer.android.com/studio",
             note: "Bundles SDK + emulator. First run: SDK Manager → install platform + build tools your project's build.gradle needs." },
  pycharm: { name: "PyCharm CE", apps: ["PyCharm CE.app", "PyCharm.app"], cask: "pycharm-ce",
             url: "https://www.jetbrains.com/pycharm/download/", note: "Or stay in VS Code with the Python extension." },
  rider:   { name: "Rider (VS for Mac is discontinued)", apps: ["Rider.app"], cask: "rider",
             url: "https://www.jetbrains.com/rider/download/",
             note: "Microsoft retired Visual Studio for Mac (Aug 2024). .NET on macOS = VS Code + C# Dev Kit, or Rider." },
};

// stack keywords (from vault project frontmatter) → IDE ids
const STACK_MAP = [
  [/swift|swiftui|ios|cocoapods|spm|objective-c/i, ["xcode", "vscode"]],
  [/typescript|node|react|next|javascript|web/i,   ["vscode", "webstorm"]],
  [/android|kotlin|gradle/i,                        ["android"]],
  [/python/i,                                       ["vscode", "pycharm"]],
  [/dotnet|c#|csharp/i,                             ["rider"]],
  [/go|rust|c\+\+/i,                                ["vscode"]],
];

const installed = (ide) =>
  (ide.apps ?? []).some(a => fs.existsSync(path.join("/Applications", a)) || fs.existsSync(path.join(os.homedir(), "Applications", a)))
  || (ide.cli && (() => { try { execFileSync("which", [ide.cli], { stdio: "ignore" }); return true; } catch { return false; } })());

const hasBrew = () => { try { execFileSync("which", ["brew"], { stdio: "ignore" }); return true; } catch { return false; } };

export function readProjects(vault) {
  const dir = path.join(vault, "projects");
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter(f => f.endsWith(".md") && !f.startsWith("_")).map(f => {
    const t = fs.readFileSync(path.join(dir, f), "utf8");
    return { name: f.replace(".md", ""), stack: t.match(/^stack:\s*\[(.*)\]/m)?.[1] ?? "" };
  });
}

export function adviseIDEs(vault) {
  if (process.platform !== "darwin")
    return console.log("IDE advisor targets macOS; skipping on this platform.");
  const projects = readProjects(vault);
  if (!projects.length) return console.log("No projects in the vault yet — run `npx paios onboard` first.");
  const needed = new Map(); // ideId → [projects]
  for (const p of projects)
    for (const [re, ides] of STACK_MAP)
      if (re.test(p.stack)) { for (const id of ides) (needed.get(id) ?? needed.set(id, []).get(id)).push(p.name); break; }
  if (!needed.size) return console.log("No IDE requirements derived from project stacks.");
  console.log("\nIDE check (derived from each project's stack):\n");
  const missing = [];
  for (const [id, projs] of needed) {
    const ide = IDES[id]; const ok = installed(ide);
    console.log(`${ok ? "✓" : "✗"} ${ide.name.padEnd(38)} needed by: ${[...new Set(projs)].join(", ")}`);
    if (!ok) missing.push(ide);
  }
  if (!missing.length) return console.log("\nAll set — every project's IDE is installed.");
  console.log("\nMissing — download pages & fastest setup:");
  for (const ide of missing) {
    console.log(`\n• ${ide.name}\n  ${ide.url}`);
    if (ide.cask) console.log(`  ${hasBrew() ? "fastest:" : "with Homebrew (brew.sh):"} brew install --cask ${ide.cask}`);
    console.log(`  ${ide.note}`);
  }
  console.log("");
}
