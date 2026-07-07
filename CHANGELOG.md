# Changelog
## 1.0.0 — 2026-07-06
First release. Highlights by layer:
- **Memory:** 5-layer hooks (single writer) + Obsidian vault (source of
  truth) + incremental disposable index (232ms full / 71ms incremental
  @2k notes; 0.32ms search). Atomic writes everywhere — crash-safe.
- **Governance:** /interview (Assumptions Register) → planner →
  perspective council + adversarial reviewer → user approval →
  production-ready exit gate. Dissent log in /decision.
- **Assistant:** JARVIS-class persona (named at onboarding), natural
  TTS, barge-in, time-of-day greeting; honest opinions,
  disagree-and-commit.
- **Command center:** voice orb + tasks/subtasks + left rail;
  light/dark; gzip; login (scrypt + throttled) and Bearer token; web
  mode refuses to start unauthenticated.
- **Onboarding:** ./bootstrap.sh installs prerequisites with consent →
  interview → per-project generated/augmented CLAUDE.md → IDE advisor.
- **Quality:** 10-test release suite (npm test), bench (npm run bench),
  release gate (npm run release-check), CI workflow.

## 1.0.2 — 2026-07-07
- installer: upstream clones now show progress, are shallow (--depth 1), never prompt for credentials (GIT_TERMINAL_PROMPT=0), time out at 180s, and a failed clone skips with a warning instead of hanging/aborting the install
- bootstrap + doctor: Node requirement raised to 22 (Claude Code 2.1.x needs it)

## 1.0.3 — 2026-07-07
- dashboard: wake phrases ("hey <assistant>") now acknowledge and open the mic instead of being queued to the inbox; "hey <assistant>, <command>" strips the wake prefix and routes the command; small-talk (thanks / who are you / stop) handled conversationally
