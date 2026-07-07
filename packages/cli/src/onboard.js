// Post-install onboarding interview: user identity, projects (stack,
// ways of working, git strategy, links), best practices. Writes the
// vault, creates folders, detects existing AI-agent configs (defer,
// never merge). /interview rules apply: inferences are confirmed.
import readline from "node:readline/promises";
import { stdin, stdout } from "node:process";
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { execFileSync } from "node:child_process";

const AGENT_CONFIGS = ["CLAUDE.md", ".claude", ".cursorrules", ".cursor", "AGENTS.md", ".github/copilot-instructions.md", ".windsurfrules"];

function detect(projectPath) {
  const d = { stack: [], ci: "", git: "", agentConfigs: [] };
  const has = (f) => fs.existsSync(path.join(projectPath, f));
  if (has("Package.swift") || has("project.pbxproj")) d.stack.push("swift");
  for (const [f, s] of [["package.json","typescript/node"],["Podfile","cocoapods"],["pyproject.toml","python"],["go.mod","go"],["Cargo.toml","rust"],["build.gradle","android"]]) if (has(f)) d.stack.push(s);
  if (has(".github/workflows")) d.ci = "GitHub Actions";
  else if (has(".gitlab-ci.yml")) d.ci = "GitLab CI"; else if (has("Jenkinsfile")) d.ci = "Jenkins";
  d.agentConfigs = AGENT_CONFIGS.filter(has);
  try { d.git = execFileSync("git", ["-C", projectPath, "rev-parse", "--abbrev-ref", "HEAD"], { stdio: ["ignore","pipe","ignore"] }).toString().trim(); } catch {}
  return d;
}

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export async function onboard(vault) {
  let q;
  let rl = null;
  if (stdin.isTTY) {
    rl = readline.createInterface({ input: stdin, output: stdout });
    q = async (t, def = "") => (await rl.question(`  ${t}${def ? ` [${def}]` : ""}: `)).trim() || def;
  } else { // scripted: one answer per line (cat answers.txt | personalised-ai-os-with-voice-assistant onboard)
    const lines = fs.readFileSync(0, "utf8").split("\n");
    let i = 0;
    q = async (t, def = "") => { const a = (lines[i++] ?? "").trim(); console.log(`  ${t}: ${a || def}`); return a || def; };
  }
  console.log("\nOnboarding interview — answers become your second brain.\n(Enter accepts the [default]; detected values are asked as questions,\nnever assumed — correct anything wrong.)\n");

  // ── identity ──
  console.log("§ You");
  const me = {
    name: await q("Name"), role: await q("Role/title"),
    stacks: await q("Primary tech stacks (comma-sep)"),
    style: await q("Working style in one line (e.g. iterative, verification-focused)"),
    growth: await q("Growth goals (what should your assistant push you toward?)"),
  };
  const assistantName = await q("Name your assistant", "Friday");
  try {
    const cfgPath = path.join(os.homedir(), ".paios", "config.json");
    const cfg = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
    cfg.assistantName = assistantName;
    cfg.userName = me.name.split(" ")[0];
    fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2));
  } catch {}
  fs.writeFileSync(path.join(vault, "identity", "rajat.md"),
`---\ntags: [identity]\nupdated: ${new Date().toISOString().slice(0,10)}\n---\n# ${me.name}\n\n- **Role:** ${me.role}\n- **Stacks:** ${me.stacks}\n- **Working style:** ${me.style}\n- **Growth goals:** ${me.growth}\n- **Assistant:** ${assistantName} — persona per CLAUDE.md §Persona\n`);

  // ── best practices / ways of working ──
  console.log("\n§ Ways of working (global)");
  const wow = {
    git: await q("Default git strategy", "feature branches + rebase, PRs required"),
    quality: await q("Non-negotiable quality gates", "build + tests + lint before every commit"),
    practices: await q("Best practices the AI must always follow (comma-sep)", "surgical diffs, TDD where practical, no secrets in code"),
  };
  const adr = path.join(vault, "decisions", "ADR-0100-ways-of-working.md");
  fs.writeFileSync(adr,
`---\ndate: ${new Date().toISOString().slice(0,10)}\nstatus: accepted\nscope: [global]\ntags: [decision, wow]\n---\n# ADR-0100 — Ways of working\n\n## Git\n${wow.git}\n\n## Quality gates\n${wow.quality}\n\n## Standing practices\n${wow.practices.split(",").map(s=>"- "+s.trim()).join("\n")}\n`);

  // ── projects loop ──
  console.log("\n§ Projects (empty name to finish)");
  const registered = [];
  while (true) {
    const name = await q("Project name");
    if (!name) break;
    const ppath = path.resolve((await q("Path", `~/dev/${slug(name)}`)).replace(/^~/, os.homedir()));
    const exists = fs.existsSync(ppath);
    if (!exists) { fs.mkdirSync(ppath, { recursive: true }); console.log(`    created ${ppath}`); }
    const d = exists ? detect(ppath) : { stack: [], ci: "", git: "", agentConfigs: [] };
    const stack = await q(`Tech stack${d.stack.length ? ` (detected: ${d.stack.join(", ")} — confirm/correct)` : ""}`, d.stack.join(", "));
    const git = await q(`Git ways of working${d.git ? ` (current branch: ${d.git})` : ""}`, wow.git);
    const ci = await q(`CI${d.ci ? ` (detected: ${d.ci} — confirm/correct)` : ""}`, d.ci || "none yet");
    const related = await q("Linked projects (comma-sep names, how they connect noted next)", "");
    const linkNote = related ? await q("How are they linked (shared pkgs / API / deploy order)") : "";
    if (d.agentConfigs.length)
      console.log(`    ⚠ existing AI-agent config detected (${d.agentConfigs.join(", ")}) — recorded as authoritative; personalised-ai-os-with-voice-assistant will FOLLOW it, not modify it.`);
    fs.writeFileSync(path.join(vault, "projects", `${slug(name)}.md`),
`---\npath: ${ppath}\nstack: [${stack}]\ngit-strategy: "${git}"\nci: "${ci}"\nrelated: [${related.split(",").filter(Boolean).map(r=>`"[[${slug(r)}]]"`).join(", ")}]\nagent-configs: [${d.agentConfigs.map(a=>`"${a}"`).join(", ")}]\nstatus: active\nregistered: ${new Date().toISOString().slice(0,10)}\n---\n# ${name}\n\n## Ways of working\n${git}; CI: ${ci}; gates: ${wow.quality}\n\n## Links & contracts\n${linkNote || "standalone"}\n\n## Agent configs\n${d.agentConfigs.length ? d.agentConfigs.map(a=>`- \`${a}\` — pre-existing, authoritative; follow it.`).join("\n") : "none — global CLAUDE.md applies"}\n`);
    {
      const { generateStackMd } = await import("./stackmd.js");
      const r = generateStackMd(ppath, name, stack, `${git}; CI: ${ci}; ${wow.quality}`);
      console.log(`    ✓ ${r.mode}: ${r.path} (template: ${r.stacks.join("+") || "generic"})${r.note ? " — " + r.note : ""}`);
    }
    registered.push(name);
  }
  if (rl) rl.close();
  console.log(`\n✓ Onboarding complete: identity, ways-of-working ADR, ${registered.length} project note(s) written to ${vault}`);
  try { (await import("./ide.js")).adviseIDEs(vault); } catch {}
  return { registered };
}
