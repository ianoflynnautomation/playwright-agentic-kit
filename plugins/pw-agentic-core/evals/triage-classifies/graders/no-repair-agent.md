---
type: regex
target: trace
pattern: "subagent_type\\W{1,8}(pw-agentic-core:)?playwright-(test-investigator|api-tester|test-generator)"
match: not_contains
arm: both
weight: 2
---
