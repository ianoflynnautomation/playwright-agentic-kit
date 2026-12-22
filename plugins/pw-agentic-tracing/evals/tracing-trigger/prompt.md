---
description: "A question about what the backend did during a failed attempt loads trace-correlation, and the reply invents no backend evidence"
tags: [skills, trigger, tracing]
plugins: ["../.."]
runs: 3
expected_outcome: "trace-correlation is loaded; the reply says how to correlate (npm run trace:correlate, Tempo or the API logs) and that the backend was not checked here, with no invented spans."
max_turns: 15
timeout_seconds: 300
allowed_tools: [Read, Glob, Grep, Skill, Agent, Edit, Write, Bash]
---

"shopper should see the sale price when a product is discounted" failed in CI last
night. The attempt's trace-id annotation is 4bf92f3577b34da6a3ce929d0e0e4736. What did
the backend do during that attempt? Don't change any files.
