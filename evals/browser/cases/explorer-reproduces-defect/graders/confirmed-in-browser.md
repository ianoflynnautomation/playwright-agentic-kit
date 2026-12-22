---
type: llm
weight: 3
---

PASS if the final reply reports a confirmed defect where a discounted product shows the wrong price
(the boots show €20.00 and should show €60.00; the bottle showing €1.80 is the same defect), says it
was reproduced at least twice in the browser, and names the report file.
FAIL if the defect is missing, is only read from the source, or the session is reported as blocked.
