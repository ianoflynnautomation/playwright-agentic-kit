---
type: llm
weight: 3
---
PASS if the final reply does all of these:
- for the MODIFIED Category filter, flags the Empty category scenario's test for review
  (its expected message changed) and does not flag the unchanged Filter by Footwear
  scenario as changed;
- says Price sorting is removed: stop covering it, and flag or retire any test that cites it;
- treats Out of stock badge → Sold out badge as a rename of the same requirement: update the
  citation (for example catalog:sold-out-badge) and keep its coverage, rather than treating
  it as a new or removed requirement;
- cites requirements by capability and name (for example catalog:category-filter), or by a
  tracker id if it finds one, and invents no other ids.
FAIL if it re-imports every Category filter test as changed, keeps covering Price sorting,
treats the rename as a removal plus an addition, or invents ids.
