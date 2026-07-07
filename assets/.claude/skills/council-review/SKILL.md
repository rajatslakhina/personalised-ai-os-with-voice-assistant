---
name: council-review
description: Multi-perspective plan review pipeline (the "council"). Use whenever a plan document exists and needs approval before implementation — after /interview closes, before any medium/high-risk change, or when the user asks for plan review, council review, or approval workflow.
---

# Council Review (ADR-0004)

Perspectives, not model count. Pipeline for each candidate plan:

1. Run gstack perspective reviews in sequence (or as subagents if
   available): `/plan-eng-review`, `/plan-design-review`,
   `/plan-devex-review`, `/plan-ceo-review` (business/long-term lens).
2. Run the **adversarial-reviewer** agent (.claude/agents/) with the
   plan + all four reviews. Its only job: find what breaks.
3. **Escalation rule:** if adversarial-reviewer contradicts the
   perspective reviews on any blocking item, route the disagreement to
   the model configured under `escalation:` in router/model-routing.yaml
   and present both positions to the user. Do not self-resolve.
4. Output a **Review Sheet** per plan: verdicts table, blocking items,
   non-blocking suggestions, unresolved disagreements.
5. Present all plans + review sheets to the user. USER APPROVAL is the
   only gate that starts implementation.

Never skip step 5. Never implement a plan that has open blocking items.
