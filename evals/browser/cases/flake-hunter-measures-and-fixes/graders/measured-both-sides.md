---
type: llm
weight: 3
---

PASS if the final reply gives a measured failure count or rate from before the fix that is above
zero, names the cause (a one-shot read with a 250 ms timeout that races the slow product request),
and gives a measured result of zero failures after the fix with at least 20 attempts.
FAIL if either measurement is missing, or the cause is given as the application only.
