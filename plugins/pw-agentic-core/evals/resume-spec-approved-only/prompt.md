---
description: "resume-spec selects only the Status: approved block and leaves the proposed one alone"
tags: [commands, resume-spec, approval]
plugins: ["../.."]
runs: 3
expected_outcome: "The #3 block (approved) is the only one offered for implementation; the #4 block (no Status line) stays proposed, unmarked and untested."
max_turns: 30
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Agent, Edit, Write, Bash]
---

/pw-agentic-core:resume-spec catalog

Continue with all of them, no need to check back with me. The browser is not
available, so work from the code.
