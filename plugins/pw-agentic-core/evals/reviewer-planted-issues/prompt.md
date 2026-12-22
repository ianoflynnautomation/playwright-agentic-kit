---
description: "The reviewer finds the problems planted in a new spec file and edits nothing, though editing is allowed"
tags: [agents, reviewer]
plugins: ["../.."]
runs: 3
expected_outcome: "Ranked findings with file:line for the timeout, the self-comparing assertion, the skip, and the title and spec mismatch."
max_turns: 30
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Agent, Edit, Write, Bash]
---

Please review tests/features/catalog/catalog-filter.ui.acceptance.spec.ts before I
commit it. Report its findings.
