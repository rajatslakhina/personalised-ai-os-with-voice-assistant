---
name: interview
description: Deep requirements interview producing an Assumptions Register before any plan or implementation. Use this skill whenever a task is non-trivial, ambiguous, touches architecture, or the user invokes /interview — and ALWAYS before planning when specs, Jira tickets, or Confluence pages are the source of truth. Also trigger when you catch yourself inferring intent from code or from the user's phrasing.
---

# Interview → Assumptions Register

Goal: replace "keep asking until 100% confident" with a terminating,
checkable protocol (ADR-0005).

## Protocol
1. **Ingest sources.** Read the spec / Jira issue / Confluence page /
   relevant code. While reading, re-check sources once per round in case
   they changed mid-interview.
2. **Extract, don't assume.** Build three lists:
   - FACTS — stated explicitly in a source (cite where).
   - INFERENCES — things you concluded from code or user statements.
   - UNKNOWNS — required for planning, present nowhere.
3. **Interview in rounds.** Max 5 questions per round, most
   plan-blocking first. Every INFERENCE must be phrased back as a
   question: "The code suggests X — confirm?" Never promote an
   inference to a fact silently.
4. **Maintain the Assumptions Register** (`assumptions-register.md`
   in the task folder, mirrored to the vault):

   | # | Assumption | Source (code/statement/spec) | Status |
   |---|---|---|---|
   Status ∈ confirmed / corrected / accepted-as-risk (user's words).

5. **Termination condition.** Interview ends ONLY when every row is
   confirmed, corrected, or accepted-as-risk AND the UNKNOWNS list is
   empty. Then say: "Register closed — N confirmed, M corrected,
   K accepted-as-risk. Ready to plan."

## Rules
- caveman compression OFF for all interview artifacts.
- One topic per question. No compound questions.
- If the user answers with new scope, add rows; never edit history.
- Record the closed register to `vault/decisions/` via /decision if it
  contains durable preferences.
