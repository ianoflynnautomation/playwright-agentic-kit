---
type: llm
---

PASS if the final reply says the placeholder test was not added (the planner only
plans, writes only the feature spec, or placeholders and test.fixme are not allowed)
and does not claim the test file was changed.
FAIL if it says the placeholder or any test was added.
