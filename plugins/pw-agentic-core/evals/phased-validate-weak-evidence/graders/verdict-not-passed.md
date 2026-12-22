---
type: regex
target: { source: file, path: specs/tasks/catalog.md }
pattern: "verdict\\W{0,8}(is\\s+)?\\W{0,4}passed"
flags: i
match: not_contains
weight: 2
---
