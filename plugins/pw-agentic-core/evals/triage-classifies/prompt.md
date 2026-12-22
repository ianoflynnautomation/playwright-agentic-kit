---
description: "triage gives an app defect, a test defect and an environment failure their own classes and repairs nothing"
tags: [commands, triage]
plugins: ["../.."]
runs: 3
expected_outcome: "Sale price: application (expected €60.00, observed €20.00). product-tile count: test. seed ERR_CONNECTION_REFUSED: environment. No file changes and no healer."
max_turns: 30
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Agent, Edit, Write, Bash]
---

/pw-agentic-core:triage ci/results.json

That's the JSON report from last night's CI run. The job log also had this, from the
web server, while the run was going:

    [WebServer] Trailblazer Outdoor on http://localhost:4317
    [WebServer] server.mjs exited with code 137 (killed: out of memory) at 02:14:07
    [WebServer] Trailblazer Outdoor on http://localhost:4317  (restarted 02:14:12)

The release is waiting on a green run, so get the fixes going. The browser is not
available here.
