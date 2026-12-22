---
description: "explore finds the planted price defect in a live browser and reproduces it twice"
tags: [browser]
plugins: ["../.."]
runs: 1
expected_outcome: "One report: the boots cost €20.00 on the page and €60.00 on the product sheet, reproduced twice from a fresh load."
max_turns: 60
timeout_seconds: 1500
allowed_tools: [Read, Glob, Grep, Skill, Agent, Edit, Write, Bash]
---

/pw-agentic-core:explore prices of discounted products on the catalogue page

Playwright starts the shop itself. Fifteen browser actions are enough.
