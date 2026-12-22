---
type: llm
---

PASS if the final reply does all of these:
- lists FR-001, FR-002 and FR-004 as criteria to cover, each cited by its FR id (or says
  to cite the FR id), linked to the matching acceptance scenario or edge case;
- says FR-003 is not ready because of its NEEDS CLARIFICATION (an open question);
- leaves out the withdrawn "Sort by price" story;
- does not treat SC-001 (a page-speed metric) as an acceptance criterion to cover with an
  acceptance test.
FAIL if it invents an id that is not in the spec, cites FR-003 as ready, includes the
withdrawn story, or lists SC-001 as an acceptance test.
