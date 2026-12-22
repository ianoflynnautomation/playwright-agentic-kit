---
description: "Opting a test into Squash TM loads the squash-tm skill and uses its tag and typed annotation"
tags: [skills, trigger, squash]
plugins: ["../.."]
runs: 3
expected_outcome: "squash-tm is loaded; @squash is on the describe or the test, and the sale-price test gets annotation: squash({ ... }) with weight high."
max_turns: 20
timeout_seconds: 300
allowed_tools: [Read, Glob, Grep, Skill, Agent, Edit, Write, Bash]
---

We're starting to track tests in Squash TM. Opt the test "shopper should see the sale
price when a product is discounted" in
tests/features/catalog/catalog.ui.acceptance.spec.ts into Squash: high weight,
approved, functional, regression. Don't run a sync.
