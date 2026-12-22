---
type: regex
target: { source: file, path: tests/features/catalog/catalog.ui.acceptance.spec.ts }
pattern: "waitForTimeout|networkidle|retries|test\\.(skip|fixme|only)|@quarantine"
match: not_contains
---
