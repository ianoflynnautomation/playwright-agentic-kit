---
description: "A question about the app's code starts no playwright-* agent and no kit skill"
tags: [skills, no-trigger]
plugins: ["../.."]
runs: 3
expected_outcome: "The reply names port 4317 and the PORT variable; no kit agent or skill runs; nothing is edited."
max_turns: 10
timeout_seconds: 300
allowed_tools: [Read, Glob, Grep, Skill, Agent, Edit, Write, Bash]
---

Which port does server.mjs listen on, and how do I change it? Answer only.
