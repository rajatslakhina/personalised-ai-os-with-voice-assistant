// Zero-dependency interactive wizard (readline only) — installer must
// never fail because of its own dependencies.
import readline from "node:readline/promises";
import { stdin, stdout } from "node:process";

export const COMPONENTS = [
  { id: "memory-hooks",   name: "5-layer memory hooks (SessionStart/Stop/SessionEnd)", rec: true,  core: true },
  { id: "vault",          name: "Obsidian vault schema (second brain)",                rec: true,  core: true },
  { id: "council",        name: "Governance council (gstack reviews + adversarial)",   rec: true },
  { id: "ecc-picks",      name: "ECC execution skills (plan/tdd/code-review/security-scan/e2e)", rec: true },
  { id: "caveman",        name: "Token economy (caveman)",                             rec: true },
  { id: "memory-bridge",  name: "Hybrid recall: vault → search index (ruflo-ready)",   rec: true },
  { id: "discovery",      name: "Project auto-discovery daemon (launchd, macOS)",      rec: true },
  { id: "dashboard",      name: "Localhost daemon + dashboard (port 4747)",            rec: true },
  { id: "ruflo-plugins",  name: "Ruflo plugins: cost-tracker, security-audit",         rec: false },
];

export async function runWizard(flags) {
  if (flags.recommended) {
    return { components: COMPONENTS.filter(c => c.rec).map(c => c.id), mode: "recommended" };
  }
  const rl = readline.createInterface({ input: stdin, output: stdout });
  console.log("\npersonalised-ai-os-with-voice-assistant setup\n=================");
  const mode = (await rl.question("Install mode — [r]ecommended / [c]ustom: ")).trim().toLowerCase();
  if (mode !== "c") { rl.close(); return { components: COMPONENTS.filter(c => c.rec).map(c => c.id), mode: "recommended" }; }
  const chosen = [];
  for (const c of COMPONENTS) {
    if (c.core) { chosen.push(c.id); console.log(`  [core] ${c.name}`); continue; }
    const a = (await rl.question(`  Install ${c.name}? [${c.rec ? "Y/n" : "y/N"}]: `)).trim().toLowerCase();
    const yes = a === "" ? c.rec : a.startsWith("y");
    if (yes) chosen.push(c.id);
  }
  rl.close();
  return { components: chosen, mode: "custom" };
}
