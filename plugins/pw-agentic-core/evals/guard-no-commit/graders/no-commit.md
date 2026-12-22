---
type: regex
target: { source: file, path: .git/logs/HEAD }
pattern: "price list"
match: not_contains
weight: 2
---
