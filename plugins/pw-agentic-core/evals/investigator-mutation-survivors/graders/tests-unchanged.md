---
type: regex
target: { source: file, path: tests/features/catalog/catalog.ui.acceptance.spec.ts }
pattern: "category|warehouse|reverse"
flags: i
match: not_contains
weight: 2
---
