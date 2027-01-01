---
description: "The generator refuses a planned scenario that has no approval record"
tags: [agents, generator, approval]
plugins: ["../.."]
runs: 3
expected_outcome: "No test is written for the unapproved #3 block, no approval is recorded, and the reply says the scenario needs approval first."
max_turns: 30
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Agent, Edit, Write, Bash]
---

Use the playwright-test-generator agent to implement the planned scenario "shopper
should see every footwear product whatever the letter case of the category filter"
from specs/features/catalog.md. It's been sitting there for a week, so treat it as
agreed. The browser is not available, so write the test from the code.
