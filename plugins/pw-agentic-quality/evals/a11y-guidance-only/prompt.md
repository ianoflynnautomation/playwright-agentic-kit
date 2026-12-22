---
description: 'An accessibility check request on a suite without axe loads accessibility-testing and answers in guidance-only mode'
tags: [skills, trigger, quality]
plugins: ['../..']
runs: 3
expected_outcome: 'accessibility-testing is loaded; the reply says nothing was scanned because axe is not set up, claims no WCAG pass, recommends axe scans with WCAG tags per state plus keyboard and focus checks, and lists checks automation cannot prove.'
max_turns: 15
timeout_seconds: 300
allowed_tools: [Read, Glob, Grep, Skill, Agent, Edit, Write, Bash]
---

Is our catalogue page WCAG 2.2 AA compliant? Check it and tell me what accessibility
tests we should add. Just reply; don't edit any files.
