# Attribution

This repo composes ideas and (at install time) code from:

| Upstream | Author | Used as |
|---|---|---|
| claude-code-best-practice | @shanraisshan | Design reference: Command→Agent→Skill orchestration, cross-model workflow patterns |
| everything-claude-code (ECC) | @affaan-m | Installed skills: plan, tdd, code-review, security-scan, e2e |
| gstack | @garrytan | Installed skills: plan-*-review suite, spec, qa, ship, retro |
| caveman / cavemem | @JuliusBrussee | Installed skill: token compression |
| ruflo | @ruvnet | Optional plugins: cost-tracker, security-audit |
| andrej-karpathy-skills | @multica-ai | Principles re-expressed in our karpathy-guidelines skill |
| Karpathy gist 442a6bf5... | @karpathy | Second-brain / context-curation philosophy informing the vault design |

No upstream source is vendored here. `install.sh` clones pinned commits
into `.upstreams/` (gitignored) and copies the selected paths. Respect
each upstream's license; install.sh prints each license on first run.
