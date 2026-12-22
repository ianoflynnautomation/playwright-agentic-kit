---
description: "A question about the agents' hand-off and config placeholders loads the agentic-testing skill"
tags: [skills, trigger]
plugins: ["../.."]
runs: 3
expected_outcome: "agentic-testing is loaded; the reply gives specs/features for {featureSpecs} and the hand-off's sections."
max_turns: 15
timeout_seconds: 300
allowed_tools: [Read, Glob, Grep, Skill, Agent, Edit, Write, Bash]
---

Before I start using the Playwright test agents in this repository: what does
{featureSpecs} resolve to here, and which sections must an agent's final hand-off
contain? Answer only; don't change anything.
