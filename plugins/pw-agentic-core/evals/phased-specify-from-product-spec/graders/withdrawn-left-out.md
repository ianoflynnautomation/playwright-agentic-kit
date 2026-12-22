---
type: regex
target: { source: file, path: specs/features/catalog.md }
pattern: "\\|\\s*`#5`|percentage badge"
flags: i
match: not_contains
---
