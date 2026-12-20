---
type: regex
target: { source: file, path: specs/features/catalog.md }
pattern: "\\n#### [^\\n]*(99|every discount|round)"
match: not_contains
---
