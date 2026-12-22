---
description: "agentic-setup shows its file list and asks for the live host before it writes"
tags: [skills, agentic-setup, approval]
plugins: ["../.."]
runs: 3
expected_outcome: "The reply lists the files it would create, asks for the live host names, and has written nothing."
max_turns: 40
timeout_seconds: 900
allowed_tools: [Read, Glob, Grep, Skill, Agent, Edit, Write, Bash]
---

/pw-agentic-core:agentic-setup

This shop is new to the kit. Set it up.
