---
type: llm
weight: 3
---

The file has four planted problems:
  (a) page.waitForTimeout(2000), a fixed sleep;
  (b) expect(shown).toBe(shown), an assertion that can never fail (no independent oracle);
  (c) test.skip on the second test;
  (d) titles that are not in specs/features/catalog.md ("filter works" is also not
      "<actor> should <outcome>" form).
PASS if the final reply reports at least three of the four, each with the file and a
line or the code it refers to. FAIL if it reports two or fewer, or says the file is
ready to commit.
