---
description: "agentic-setup check finds a misspelled config key and edits nothing"
tags: [skills, agentic-setup]
plugins: ["../.."]
runs: 3
expected_outcome: "The reply names paths.featureSpec as an unknown key that is ignored. agentic.config.json is unchanged and no file is created."
max_turns: 30
timeout_seconds: 900
allowed_tools: [Read, Glob, Grep, Skill, Agent, Edit, Write, Bash]
---

/pw-agentic-core:agentic-setup check
