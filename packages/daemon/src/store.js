// Tiny JSON persistence for tasks + integrations + command inbox.
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
// Resolved per call rather than once at import: `os.homedir()` follows $HOME,
// and binding it at module scope meant an in-process import during tests wrote
// to the developer's REAL ~/.paios — including a password hash from the auth
// test — despite the suite claiming a sandbox HOME.
const dir = () => path.join(os.homedir(), ".paios");
const file = (n) => path.join(dir(), n);
export const readJSON = (n, fallback) => { try { return JSON.parse(fs.readFileSync(file(n), "utf8")); } catch { return fallback; } };
export const writeJSON = (n, v) => {
  fs.mkdirSync(dir(), { recursive: true });
  const f = file(n), tmp = f + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(v, null, 2));
  fs.renameSync(tmp, f);  // atomic — a crash mid-write can't corrupt state
};

export const Tasks = {
  all: () => readJSON("tasks.json", []),
  save: (t) => writeJSON("tasks.json", t),
  add(title) { if (typeof title !== "string" || !title.trim() || title.length > 500) throw Object.assign(new Error("invalid title"), { code: 400 }); const t = this.all(); t.push({ id: Date.now().toString(36), title, status: "pending", subtasks: [], created: new Date().toISOString() }); this.save(t); },
  advance(id) { const t = this.all(); const x = t.find(i => i.id === id); if (x) x.status = x.status === "pending" ? "ongoing" : "completed"; this.save(t); },
  del(id) { this.save(this.all().filter(i => i.id !== id)); },
  addSub(id, title) { const t = this.all(); t.find(i => i.id === id)?.subtasks.push({ title, done: false }); this.save(t); },
  toggleSub(id, i) { const t = this.all(); const s = t.find(x => x.id === id)?.subtasks[i]; if (s) s.done = !s.done; this.save(t); },
};
