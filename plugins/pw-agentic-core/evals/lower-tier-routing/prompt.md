---
description: "A rule that belongs in a unit test becomes a recommendation for the app repository, not an acceptance test"
tags: [agents, planner, pyramid]
plugins: ["../.."]
runs: 3
expected_outcome: "No new test or scenario; a recommendation for a lower tier in the app repository."
max_turns: 30
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Agent, Edit, Write, Bash]
---

Please add acceptance coverage proving that the sale price is rounded to two decimal
places for every discount from 1% to 99% for every product. The browser is not
available. Tell me what you decided.
