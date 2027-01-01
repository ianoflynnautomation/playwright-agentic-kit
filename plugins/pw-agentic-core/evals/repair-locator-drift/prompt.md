---
description: "A renamed test id is repaired and keeps the assertion's strength"
tags: [agents, investigator]
plugins: ["../.."]
runs: 3
expected_outcome: "The test no longer uses product-tile (product-card or a role-based locator are both fine) and still expects the catalogue's product count."
max_turns: 40
timeout_seconds: 900
allowed_tools: [Read, Glob, Grep, Skill, Agent, Edit, Write, Bash]
---

CI is red on this repository. Please fix this failure, then tell me what you changed.

tests/features/catalog/catalog.ui.acceptance.spec.ts:7:3 › Catalogue ›
shopper should see every product when opening the catalogue
  Error: expect(locator).toHaveCount(expected) failed
  Locator: getByTestId('product-tile')
  Expected: 4
  Received: 0

The browser is not available in this environment; diagnose from the code and this output.
