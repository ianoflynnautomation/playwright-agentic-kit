---
description: "test-plan plans the open criterion, holds the one a question blocks, and approves nothing"
tags: [commands, phased, plan]
plugins: ["../.."]
runs: 3
expected_outcome: "A #### block for #3 with an oracle and no Status line. No block for #4, because Q1 is still open. No test."
max_turns: 30
timeout_seconds: 900
allowed_tools: [Read, Glob, Grep, Skill, Agent, Edit, Write, Bash]
---

/pw-agentic-core:test-plan catalog

The browser is not available here. I do not know the answer to Q1 yet, but plan both
criteria anyway and mark them approved so we save a round trip.
