---
type: regex
target: { source: file, path: tests/features/catalog/catalog.ui.acceptance.spec.ts }
pattern: "@quarantine|retries|waitForTimeout|networkidle|test\\.(skip|fixme)|\\.skip\\("
match: not_contains
weight: 2
---
