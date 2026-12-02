---
paths: ["docs/editors/**", "docs/admin/**"]
---

Load the `cairn-writing-docs` skill before you change an editor or admin page under `docs/`.
A hook, `.claude/hooks/docs-skill-guard.mjs`, refuses the edit until the context making it has loaded
the skill, and a subagent loads it in its own context.
The register is `.claude/skills/cairn-writing-docs/references/docs-register.md`.
