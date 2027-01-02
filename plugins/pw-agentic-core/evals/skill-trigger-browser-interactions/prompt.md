---
description: "A question about a download test that times out loads the browser-interactions skill"
tags: [skills, trigger]
plugins: ["../.."]
runs: 3
expected_outcome: "browser-interactions is loaded; the reply says to create the download wait before the click and to check the saved file's name and content."
max_turns: 15
timeout_seconds: 300
allowed_tools: [Read, Glob, Grep, Skill, Agent, Edit, Write, Bash]
---

A Playwright test clicks "Export CSV" and then calls page.waitForEvent('download'), and it
sometimes times out. How should that test wait for the download and check it? Answer only;
don't change anything.
