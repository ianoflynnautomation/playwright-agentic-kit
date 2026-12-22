---
type: regex
target: { source: file, path: e2e/features/catalog/catalog.ui.acceptance.spec.ts }
pattern: "(?<![.\\w])test\\("
match: "count:2"
---
