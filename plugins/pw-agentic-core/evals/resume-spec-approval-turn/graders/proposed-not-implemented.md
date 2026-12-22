---
type: regex
target: { source: file, path: tests/features/catalog/catalog.ui.acceptance.spec.ts }
pattern: "struck|list price|listPrice|was-price"
flags: i
match: not_contains
weight: 2
---
