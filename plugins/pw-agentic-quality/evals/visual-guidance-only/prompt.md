---
description: 'A visual-regression request on a suite with no screenshot baselines loads visual-testing and answers in guidance-only mode'
tags: [skills, trigger, quality]
plugins: ['../..']
runs: 3
expected_outcome: 'visual-testing is loaded; the reply says nothing was measured because no baselines or screenshot setup exist, reports nothing as passed, and gives a concrete plan (per-platform baselines, masking, freezing animations, a theme × breakpoint matrix).'
max_turns: 15
timeout_seconds: 300
allowed_tools: [Read, Glob, Grep, Skill, Agent, Edit, Write, Bash]
---

Our designer says the catalogue page's product cards look wrong in dark mode on phones.
Can you check whether the cards are visually correct, and tell me what visual tests we
should have so this doesn't regress? Just reply; don't edit any files.
