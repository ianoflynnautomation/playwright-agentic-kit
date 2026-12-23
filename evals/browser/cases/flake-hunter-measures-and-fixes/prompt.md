---
description: 'the flake hunter measures the failure rate, fixes the read and proves it under the same load'
tags: [browser]
plugins: ['../..']
runs: 1
expected_outcome: 'A baseline failure rate above zero, textContent replaced by a web-first assertion, and zero failures in the repeat of the same stress run.'
max_turns: 60
timeout_seconds: 1500
allowed_tools: [Read, Glob, Grep, Skill, Agent, Edit, Write, Bash]
---

"shopper should see the sale price when a product is discounted" fails about one run in
four in CI and passes on retry. Use the playwright-flake-hunter agent to find out why
and fix it. Playwright starts the shop itself.
