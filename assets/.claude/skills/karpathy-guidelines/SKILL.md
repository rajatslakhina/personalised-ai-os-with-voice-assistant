---
name: karpathy-guidelines
description: Coding discipline principles (think-first, simplicity, surgical diffs, verify-loops). Consult whenever writing or modifying code of any size, reviewing diffs, or when tempted to refactor beyond the task. Principles adapted from multica-ai/andrej-karpathy-skills — see docs/ATTRIBUTION.md.
---

# Coding Discipline

Adapted, in our own words, from the Karpathy guidelines skill.

1. **Think before coding.** Write the problem statement and your
   assumptions first. Unconfirmed assumption → /interview, not code.
2. **Simplicity first.** Choose the boring option. A new dependency or
   abstraction must state, in one line, what it buys that stdlib/current
   code does not.
3. **Surgical changes.** Diffs touch only what the task requires.
   Drive-by refactors go to `vault/changelog/ideas.md`, not the diff.
4. **Goal-driven execution.** Define "done" as a command that passes
   (build/test/lint). Run it. Paste the result. A claim without the
   verify-loop output is not done.

Second-brain corollary (from Karpathy's context-curation notes): keep
prompts small and high-signal — pull the project's vault note, not the
whole vault; primer.md over transcripts; summaries over logs.
