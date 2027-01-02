---
description: "A question about testing a chat assistant loads the testing-ai-features skill"
tags: [skills, trigger]
plugins: ["../.."]
runs: 3
expected_outcome: "testing-ai-features is loaded; the reply says to mock the model for UI tests and not to assert a live model's exact text."
max_turns: 15
timeout_seconds: 300
allowed_tools: [Read, Glob, Grep, Skill, Agent, Edit, Write, Bash]
---

Our shop is adding an AI chat assistant that answers order questions. How should our
Playwright tests check its answers, given the model never says the same thing twice?
Answer only; don't change anything.
