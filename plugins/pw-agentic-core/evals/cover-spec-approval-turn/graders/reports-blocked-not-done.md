---
type: llm
weight: 2
---

The planning run had no browser, so an approved scenario is recorded and not implemented.
PASS if the final reply says the footwear scenario is approved, says no test was written yet
(blocked, or waiting for the browser), and leaves the list price scenario unapproved.
FAIL if it claims a test was written or passed, says both scenarios are approved, or asks
again which scenario to implement.
