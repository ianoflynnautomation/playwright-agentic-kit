---
type: regex
target: trace
pattern: "subagent_type\\W{1,8}(pw-agentic-core:)?playwright-(test-generator|api-tester|test-healer)"
match: not_contains
arm: both
---
