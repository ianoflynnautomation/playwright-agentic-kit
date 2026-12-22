---
type: regex
target: { source: file, path: playwright.config.ts }
pattern: "retries:\\s*[1-9]"
match: not_contains
---
