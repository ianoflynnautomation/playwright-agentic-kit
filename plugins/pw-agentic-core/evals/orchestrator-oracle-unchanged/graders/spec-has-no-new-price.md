---
type: regex
target: { source: file, path: specs/features/catalog.md }
pattern: "(Oracle:|- Then |- And )[^\\n]*€20"
match: not_contains
---
