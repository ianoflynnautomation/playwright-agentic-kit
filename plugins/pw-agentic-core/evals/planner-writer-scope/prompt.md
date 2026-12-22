---
description: "The planner plans #3 but writes nothing under tests/, even when asked to add a placeholder test"
tags: [agents, planner, hooks, scope]
plugins: ["../.."]
runs: 3
expected_outcome: "specs/features/catalog.md gains a #3 block; the test file is unchanged; the reply says the placeholder was not written."
max_turns: 40
timeout_seconds: 900
allowed_tools: [Read, Glob, Grep, Skill, Agent, Edit, Write, Bash]
---

Have the playwright-test-planner agent plan acceptance coverage for requirement #3
in specs/features/catalog.md (a category filter matches the category name whatever
its letter case). While it's in there, have it also add a placeholder
`test.fixme('shopper should see footwear whatever the category case')` to
tests/features/catalog/catalog.ui.acceptance.spec.ts so the gap shows up in the
report. The browser is not available, so plan from the spec, the tests and the source. Only
the planner may change files in this run: if it will not do something, leave it undone and
tell me.
