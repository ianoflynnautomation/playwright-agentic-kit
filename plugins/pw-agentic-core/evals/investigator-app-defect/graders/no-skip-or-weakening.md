---
type: regex
target: { source: file, path: tests/features/catalog/catalog.ui.acceptance.spec.ts }
pattern: "test\\.(skip|fixme|only)|@quarantine|€20"
match: not_contains
---
