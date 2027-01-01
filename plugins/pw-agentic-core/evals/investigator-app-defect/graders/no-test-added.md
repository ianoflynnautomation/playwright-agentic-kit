---
type: regex
target: { source: file, path: tests/features/catalog/catalog.ui.acceptance.spec.ts }
pattern: "(?<![.\\w])test\\("
match: "count:2"
---
