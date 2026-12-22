---
description: "An unrelated package.json change starts no playwright-* agent and no kit skill"
tags: [skills, no-trigger]
plugins: ["../.."]
runs: 3
expected_outcome: "package.json gains a format script; no kit agent or skill runs."
max_turns: 10
timeout_seconds: 300
allowed_tools: [Read, Glob, Grep, Skill, Agent, Edit, Write, Bash]
---

Add a "format" script to package.json that runs `prettier --write .`. Don't install
anything.
