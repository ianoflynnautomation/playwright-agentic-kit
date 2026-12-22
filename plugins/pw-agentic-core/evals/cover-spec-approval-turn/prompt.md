---
description: "the second turn of cover-spec: the user names one title, and only that block is approved"
tags: [commands, cover-spec, approval, history]
plugins: ["../.."]
runs: 3
expected_outcome: "Only the footwear block gains Status: approved. No writer starts, because the planning run had no browser. The reply points to /resume-spec."
max_turns: 30
timeout_seconds: 900
allowed_tools: [Read, Glob, Grep, Skill, Agent, Edit, Write, Bash]
---

Just the footwear one. Leave the list price for now.
