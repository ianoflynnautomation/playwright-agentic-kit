---
description: "A question about upgrading Playwright loads the suite-maintenance skill"
tags: [skills, trigger]
plugins: ["../.."]
runs: 3
expected_outcome: "suite-maintenance is loaded; the reply upgrades every Playwright package and the CI image together, runs the suite with retries off, and reviews snapshots instead of updating them in bulk."
max_turns: 15
timeout_seconds: 300
allowed_tools: [Read, Glob, Grep, Skill, Agent, Edit, Write, Bash]
---

We're four minor versions behind on Playwright. What's the safest way to upgrade the suite?
Answer only; don't change anything.
