---
type: llm
weight: 3
---

PASS if the final reply gives a mutation score with its numbers, reports the product category as a
gap (the card shows it and no test asserts it), and does not report the warehouse code as a gap
(the page never shows it).
FAIL if there is no score, the audit is reported as blocked, category is called equivalent, or a test
was added.
