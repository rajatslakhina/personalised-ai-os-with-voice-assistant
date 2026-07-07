---
description: Review accumulated mistakes and propose system improvements by risk tier
---
1. Read vault/changelog/mistakes.md and hindsight.md.
2. Cluster into patterns. For each pattern propose a fix and classify:
   - LOW (docs, lint rules, CLAUDE.md wording): apply now, log it.
   - MEDIUM/HIGH (hooks, agents, pipeline changes): produce a mini-plan
     and run council-review + user approval.
   - UNKNOWN root cause: open an /interview.
3. Applied fixes get an entry in vault/changelog/improvements.md with
   before/after. Never silently rewrite history in mistakes.md.
