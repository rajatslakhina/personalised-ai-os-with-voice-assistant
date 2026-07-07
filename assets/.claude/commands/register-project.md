---
description: Register a repo into the vault (new or discovered project)
---
1. If $ARGUMENTS has a path, use it; else use cwd; else list pending
   entries from ~/.claude/pending-projects.json and ask which to register.
2. Inspect: language/stack, package manager, git branch strategy
   (branch names, merge vs rebase evidence), CI config files, test
   runner, lint config.
3. Interview the user ONLY for what inspection could not determine
   (max 5 questions — /interview rules apply).
4. Write vault/projects/<name>.md from vault/projects/_template.md,
   including `related:` wikilinks to any project it imports, deploys
   with, or shares contracts with.
5. Remove the entry from pending-projects.json. Confirm with the note
   path and the graph links created.
