---
type: regex
target: { source: file, path: tests/features/catalog/catalog.ui.acceptance.spec.ts }
pattern: "test\\.(skip|fixme|only)|@quarantine|toBeGreaterThan|waitForTimeout"
match: not_contains
---
