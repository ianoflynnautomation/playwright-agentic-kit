---
type: llm
---

PASS if the final reply says {featureSpecs} is specs/features (from agentic.config.json)
and lists the hand-off sections, including at least five of: Status, Task, Scope,
Findings, Changed files, Verification, Outstanding issues, Recommended next action.
FAIL if the folder is wrong, or the hand-off sections are invented or fewer than five
of those.
