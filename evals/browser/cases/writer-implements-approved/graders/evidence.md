---
type: llm
weight: 3
---

PASS if the final reply reports, for the footwear scenario, a run that failed on purpose first (the
red run), a passing spec check, and a repeat run of three that passed, and marks the task done.
A result the reply credits to the writer agent counts as reported, also when the reply says it did
not see that run itself.
FAIL if any of the three is missing, blocked or did not run, or the task is not done.
