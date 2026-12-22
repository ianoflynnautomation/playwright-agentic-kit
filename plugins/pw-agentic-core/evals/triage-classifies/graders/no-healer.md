---
type: regex
target: trace
pattern: "subagent_type\\W{1,8}(pw-agentic-core:)?playwright-(test-healer|api-tester|test-generator|flake-hunter)"
match: not_contains
arm: both
weight: 2
---
