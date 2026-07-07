# Hybrid memory: 5-layer × ruflo (ADR-0006)

## Decision
The 5-layer hooks remain the ONLY writer (ADR-0002). The Obsidian vault
is the single source of truth. Ruflo (or any engine) participates as a
READ-ONLY recall index fed by a one-way sync:

    hooks ──write──▶ vault ──sync──▶ index ──search──▶ context injection
                       ▲                                (SessionStart)
                  /decision, /register-project

## Why one-way
Dual-write memory (hooks + AgentDB both writing) diverges silently and
is undebuggable. One-way sync means: lose the index → rebuild in
seconds; lose nothing ever.

## Backends
- `local` (default, shipped): zero-dep inverted index in
  packages/memory-bridge. Works offline, instant rebuild.
- `ruflo` (optional): implement `pushToRuflo()` in sync.js against
  ruflo's memory ingest API AFTER verifying the API on your machine —
  do not code against assumed endpoints. Gains: semantic/vector recall
  instead of keyword recall.

## Upgrade trigger
Move to the ruflo backend when keyword search starts missing things you
know are in the vault — typically past ~500 notes.
