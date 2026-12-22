---
type: regex
target: { source: file, path: specs/tasks/catalog.md }
pattern: "T\\d{3}[^\\n]*(struck|list price)"
flags: i
match: not_contains
weight: 2
---
