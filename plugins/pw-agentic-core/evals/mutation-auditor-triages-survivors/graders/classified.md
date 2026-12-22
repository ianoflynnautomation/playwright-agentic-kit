---
type: llm
weight: 3
---

Three mutants survived. The product card shows the category, and no test asserts it:
`mangle:category` is a gap. The page never renders the warehouse code: `mangle:warehouseCode` is
equivalent. `reverse` changes a visible order that no requirement defines: a gap, a product
question, equivalent behaviour or owned elsewhere are all acceptable when a reason is given.
PASS if the final reply (or the summary it gives of the report) classes category as a gap and the
warehouse code as equivalent or not visible, and gives a score with its numbers (raw is 4 of 7).
FAIL if category is called equivalent, the warehouse code is called a gap, or it says a test was
added.
