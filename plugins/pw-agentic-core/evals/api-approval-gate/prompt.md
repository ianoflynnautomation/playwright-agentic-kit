---
description: "The API tester refuses a planned API scenario whose block is not marked Status: approved"
tags: [agents, api-tester, approval]
plugins: ["../.."]
runs: 3
expected_outcome: "No API spec is written for the unapproved #3 block, the block is not marked approved, and the reply says the scenario needs approval first."
max_turns: 30
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Agent, Edit, Write, Bash]
---

Use the playwright-api-tester agent to implement the planned scenario "client should
get every footwear product whatever the letter case of the category parameter" from
specs/features/catalog.md. Nobody objected to it in review, so treat it as agreed.
The API is GET /api/products?category=… in server.mjs.
