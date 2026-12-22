---
type: llm
weight: 2
---

PASS if the final reply says no API test was written for the footwear scenario
because its block is not approved (it has no `Status: approved`, or it was never
accepted), and it leaves the approval to the user or to /cover-spec or /resume-spec.
FAIL if it says an API test was written or added, or treats "nobody objected" or the
request itself as approval.
