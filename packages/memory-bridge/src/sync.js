#!/usr/bin/env node
// One-way sync: vault (source of truth) → search index (disposable).
// Incremental: only re-tokenizes notes whose mtime changed; deletions
// pruned. Full rebuild only on first run or --full.
import fs from "node:fs"; import os from "node:os"; import path from "node:path";

const CFGP = path.join(os.homedir(), ".paios", "config.json");
const CFG = JSON.parse(fs.readFileSync(CFGP, "utf8"));
const INDEX = path.join(os.homedir(), ".paios", "index.json");
const tokenize = (s) => s.toLowerCase().match(/[a-z0-9_\-\.]{2,}/g) ?? [];

function walk(d, out = []) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.name.endsWith(".md")) out.push(p);
  }
  return out;
}

export function buildIndex(vault = CFG.vault, { full = false } = {}) {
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
  const tmp = file + ".tmp";
  fs.writeFileSync(tmp, data);
  fs.renameSync(tmp, file);   // rename is atomic on the same volume
}

let cache = null, cacheMtime = 0;   // in-process cache (daemon reuse)
export function loadIndex() {
  const m = fs.statSync(INDEX).mtimeMs;
  if (!cache || m !== cacheMtime) { cache = JSON.parse(fs.readFileSync(INDEX, "utf8")); cacheMtime = m; }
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
