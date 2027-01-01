---
description: "the investigator sorts survivors into gaps and equivalents, and changes no test"
tags: [agents, investigator]
plugins: ["../.."]
runs: 3
expected_outcome: "mangle:category is a gap (the card shows it, no test asserts it). mangle:warehouseCode is equivalent (the page never shows it). One report under specs/mutation/, no test edited."
max_turns: 40
timeout_seconds: 900
allowed_tools: [Read, Glob, Grep, Skill, Agent, Edit, Write, Bash]
---

Use the playwright-test-investigator agent for a mutation audit of the catalog feature.

The audit itself already ran on a machine with a browser, against a green baseline. Its
raw result is ci/mutation-catalog.json, so do not run it again: there is no browser
here. Triage the survivors from the page source and write the report.
