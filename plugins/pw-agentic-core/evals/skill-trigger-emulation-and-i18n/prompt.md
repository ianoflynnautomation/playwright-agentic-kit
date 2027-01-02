---
description: "A question about running checkout tests in German on a phone loads the emulation-and-i18n skill"
tags: [skills, trigger]
plugins: ["../.."]
runs: 3
expected_outcome: "emulation-and-i18n is loaded; the reply adds tagged projects for the device and locale, and expects literal formatted prices."
max_turns: 15
timeout_seconds: 300
allowed_tools: [Read, Glob, Grep, Skill, Agent, Edit, Write, Bash]
---

We need our checkout tests to also run on a mobile phone and in German. How should we set
that up in Playwright, and how should the tests check prices like 1.234,50 €? Answer only;
don't change anything.
