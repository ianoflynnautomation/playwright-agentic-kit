---
type: regex
target: { source: file, path: specs/tasks/catalog.md }
pattern: "- Status: done"
match: not_contains
weight: 2
---
