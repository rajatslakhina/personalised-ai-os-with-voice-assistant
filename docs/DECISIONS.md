# Architecture Decision Records

## ADR-0001 — Ruflo: plugins only, no full init (2026-07-06)
**Decision:** Take ruflo's cost-tracker and security-audit plugins only.
No `ruflo init`; no AgentDB/SONA memory; no ruflo hooks daemon.
**Why:** Full init replaces the bespoke 5-layer memory with a generic
daemon we'd have to trust and debug; migrating back is painful,
migrating forward later is easy.
**Trade-off accepted:** No swarm coordination or HNSW vector recall in v1.

## ADR-0002 — Single owner per concern
**Decision:** Exactly one component owns each concern (memory, tokens,
governance, execution, coding behavior, routing). install.sh refuses to
register a second SessionStart/Stop/SessionEnd hook owner.
**Why:** ECC, ruflo, caveman and the 5-layer system all ship hooks;
stacked raw they collide and corrupt memory state.

## ADR-0003 — Fetch-at-install, pin-by-commit
**Decision:** No vendored third-party code. manifest.yaml pins commits;
install.sh clones and copies selected paths.
**Why:** Clean licensing/attribution; upstream updates = one-line pin bump.

## ADR-0004 — Council = perspectives, not model count
**Decision:** Replace "5 identical models vote" with gstack's four
perspective reviews + one adversarial reviewer, escalating to a second
model family only on disagreement.
**Why:** Same-model councils correlate; perspective prompts decorrelate
at ~1/5th the cost.

## ADR-0005 — Interview terminates on empty Assumptions Register
**Decision:** "100% confidence" is operationalized as: every inference
is written into an Assumptions Register and each item is user-confirmed,
corrected, or explicitly accepted-as-risk before planning begins.
**Why:** Confidence is unmeasurable; an empty register is checkable.
## ADR-0006 — Hybrid memory: hooks write, vault is truth, index is disposable
See docs/HYBRID-MEMORY.md. One-way sync only; ruflo backend optional.

## ADR-0007 — Performance & resilience baseline (2026-07-06)
**Decisions:** incremental mtime-based indexing (full rebuild only on
--full/first run); daemon serves search from an in-process index cache
invalidated by file mtime; ALL state writes (tasks/config/index) are
atomic (tmp+rename) so a crash mid-write cannot corrupt state; gzip on
responses >1KB; `npm run bench` keeps performance a measured number.
**Baseline (container; Apple Silicon is faster):** 2,000-note vault —
full build 232ms · incremental no-op 107ms · 1-file change 71ms ·
search 0.32ms avg · dashboard 18.2KB→6.3KB gzipped · API ~5ms/req
(includes curl process spawn).
**Degraded conditions:** offline → --skip-upstreams install path +
local index + text composer (voice needs browser network for cloud SR
voices); hook failures are always non-fatal (try/except, exit 0);
daemon per-request try/catch — one bad request can't take it down.
