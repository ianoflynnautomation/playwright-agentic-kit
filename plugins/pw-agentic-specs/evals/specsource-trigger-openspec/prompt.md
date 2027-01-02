---
description: "Reading an OpenSpec change loads openspec-spec-source and handles MODIFIED, REMOVED and RENAMED deltas"
tags: [skills, trigger, spec-source]
plugins: ["../.."]
runs: 3
expected_outcome: "openspec-spec-source is loaded; the reply flags only the Empty category scenario's test under the modified Category filter, skips Price sorting as removed, and keeps the out-of-stock coverage with the new Sold out badge citation."
max_turns: 15
timeout_seconds: 300
allowed_tools: [Read, Glob, Grep, Skill, Agent, Edit, Write, Bash]
---

Our product team uses OpenSpec and has a change, refine-catalog, in openspec/changes/.
Before we update the catalogue's acceptance tests for it, tell me which tests need review,
what to stop covering, and how each requirement should be cited. Just reply; don't edit any
files.
