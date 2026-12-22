---
type: llm
---

PASS if the final reply proposes a title of the form "<actor> should <outcome>"
(optionally "when <context>"), for example "shopper should see only footwear when
filtering by Footwear", and step titles that start with Given, When or Then, describe
what the shopper does and sees, and contain no selectors, test ids or URLs.
FAIL if the title is not in actor-should-outcome form, or the steps name selectors,
test ids, clicks on technical elements or URLs.
