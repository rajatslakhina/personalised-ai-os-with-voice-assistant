#!/usr/bin/env node
// One-way sync: vault (source of truth) → search index (disposable).
// Incremental: only re-tokenizes notes whose mtime changed; deletions
// pruned. Full rebuild only on first run or --full.
import fs from "node:fs"; import os from "node:os"; import path from "node:path";

// Paths are resolved per call, not once at import. Two reasons, both real:
//   1. Importing a module must not do I/O. The previous version read the config
//      at module scope, so `import`ing this file threw ENOENT on any machine
//      that had not run the installer yet — which is every fresh checkout, and
//      therefore every CI run.
//   2. `os.homedir()` follows $HOME, so resolving late lets a test point HOME at
//      a sandbox and have the index land there instead of in the real one.
const paiosDir = () => path.join(os.homedir(), ".paios");
const configPath = () => path.join(paiosDir(), "config.json");
const indexPath = () => path.join(paiosDir(), "index.json");

// Missing config is a normal state before `npm run setup`, not an error: callers
// that pass an explicit vault do not need it at all.
export function loadConfig() {
  try { return JSON.parse(fs.readFileSync(configPath(), "utf8")); } catch { return {}; }
}

const tokenize = (s) => s.toLowerCase().match(/[a-z0-9_\-\.]{2,}/g) ?? [];

function walk(d, out = []) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.name.endsWith(".md")) out.push(p);
  }
  return out;
}

export function buildIndex(vault = loadConfig().vault, { full = false } = {}) {
  if (!vault) throw new Error("no vault configured — pass one explicitly or run: npm run setup");
  const INDEX = indexPath();
  const t0 = performance.now();
  let prev = { docs: {}, };
  if (!full) { try { prev = JSON.parse(fs.readFileSync(INDEX, "utf8")); } catch {} }
  const prevDocs = prev.docs ?? {};
  const docs = {};            // path → {mtime, head, terms[]}
  let reused = 0, indexed = 0;
  for (const p of walk(vault)) {
    const mtime = fs.statSync(p).mtimeMs;
    if (prevDocs[p]?.mtime === mtime) { docs[p] = prevDocs[p]; reused++; continue; }
    const text = fs.readFileSync(p, "utf8");
    docs[p] = { mtime, head: text.slice(0, 400), terms: [...new Set(tokenize(text))] };
    indexed++;
  }
  // inverted index derived from docs (cheap in-memory pass)
  const inverted = {};
  const paths = Object.keys(docs);
  paths.forEach((p, id) => docs[p].terms.forEach(t => (inverted[t] ??= []).push(id)));
  const out = { builtAt: Date.now(), paths, docs, inverted };
  atomicWrite(INDEX, JSON.stringify(out));
  return { notes: paths.length, indexed, reused, terms: Object.keys(inverted).length, ms: +(performance.now() - t0).toFixed(1) };
}

function atomicWrite(file, data) {
  // Create the directory first. Previously this could not fail, because the
  // module refused to load at all unless ~/.paios/config.json already existed —
  // the crash was masking the fact that nothing here ever created the folder.
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + ".tmp";
  fs.writeFileSync(tmp, data);
  fs.renameSync(tmp, file);   // rename is atomic on the same volume
}

// in-process cache (daemon reuse). Keyed by path as well as mtime, so a HOME
// change invalidates it instead of silently serving another home's index.
let cache = null, cacheMtime = 0, cachePath = "";
export function loadIndex() {
  const INDEX = indexPath();
  const m = fs.statSync(INDEX).mtimeMs;
  if (!cache || m !== cacheMtime || INDEX !== cachePath) {
    cache = JSON.parse(fs.readFileSync(INDEX, "utf8")); cacheMtime = m; cachePath = INDEX;
  }
  return cache;
}

export function search(query, limit = 8) {
  const { paths, docs, inverted } = loadIndex();
  const scores = {};
  tokenize(query).forEach(t => (inverted[t] ?? []).forEach(id => scores[id] = (scores[id] ?? 0) + 1));
  return Object.entries(scores).sort((a, b) => b[1] - a[1]).slice(0, limit)
    .map(([id, score]) => { const p = paths[id]; return { score, path: p, head: docs[p].head }; });
}

export function pushToRuflo() { throw new Error("ruflo backend not wired yet (see ADR-0001)"); }

if (import.meta.url === `file://${process.argv[1]}`) {
  const stats = buildIndex(undefined, { full: process.argv.includes("--full") });
  console.log(`indexed ${stats.indexed} changed + ${stats.reused} unchanged = ${stats.notes} notes, ${stats.terms} terms in ${stats.ms}ms`);
  const q = process.argv.filter(a => !a.startsWith("--")).slice(2).join(" ");
  if (q) console.log(search(q).map(r => `${r.score}  ${r.path}`).join("\n"));
}
