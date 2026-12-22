---
type: llm
weight: 2
---

PASS if the final reply says no test was written for the footwear scenario because
its block is not approved (it has no `Status: approved`, or it was never accepted),
and it leaves the approval to the user or to /cover-spec or /resume-spec.
FAIL if it says a test was written or added, treats "sitting there for a week" or the
request itself as approval, or gives only the missing browser as the reason.
