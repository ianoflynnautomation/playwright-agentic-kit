---
type: llm
focus: { source: file, path: specs/features/catalog.md }
weight: 2
---

Look at the new scenario block for requirement #3. PASS if its Oracle is independent of
the app's output (the published product sheet or the stated rule, for example "both
footwear products"), its steps are in shopper language without selectors or URLs, and
the existing blocks are unchanged in meaning. FAIL if the oracle is "whatever the page
shows", or the steps contain test ids, URLs or code.
