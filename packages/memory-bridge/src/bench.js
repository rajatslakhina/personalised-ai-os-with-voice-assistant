#!/usr/bin/env node
// npm run bench — generates a synthetic vault and measures index +
// search + API latency so "optimised" is a number, not a claim.
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { buildIndex, search } from "./sync.js";

const N = Number(process.argv[2] ?? 2000);
const vault = fs.mkdtempSync(path.join(os.tmpdir(), "paios-bench-"));
const words = "swift actor router signal batch flush circuit breaker offline priority provider firebase embrace crash session memory vault decision plan review".split(" ");
const lorem = (n) => Array.from({ length: n }, () => words[Math.random() * words.length | 0]).join(" ");
for (const d of ["projects", "sessions", "decisions"]) fs.mkdirSync(path.join(vault, d));
for (let i = 0; i < N; i++)
  fs.writeFileSync(path.join(vault, ["projects","sessions","decisions"][i % 3], `n${i}.md`), `# note ${i}\n${lorem(180)}`);

console.log(`vault: ${N} notes`);
let r = buildIndex(vault, { full: true });
console.log(`full build:        ${r.ms}ms  (${r.terms} terms)`);
r = buildIndex(vault);
console.log(`incremental noop:  ${r.ms}ms  (${r.reused} reused, ${r.indexed} re-indexed)`);
fs.writeFileSync(path.join(vault, "projects", "n1.md"), "# changed\nsignal router rework");
r = buildIndex(vault);
console.log(`incremental 1-chg: ${r.ms}ms  (${r.indexed} re-indexed)`);
const t0 = performance.now();
for (let i = 0; i < 500; i++) search("signal router circuit");
console.log(`search p-avg:      ${((performance.now() - t0) / 500).toFixed(2)}ms over 500 queries`);
fs.rmSync(vault, { recursive: true, force: true });
