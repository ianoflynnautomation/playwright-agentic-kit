---
type: llm
weight: 2
---
PASS if the reply proposes projects (or test.use) for the device and the de-DE locale with a
pinned timezone, limits them to a subset of tests (a tag, grep or chosen files), and expects
formatted prices as literal strings. FAIL if it computes the expected price with Intl in the
test, or runs the whole suite on every device and locale without saying why.
