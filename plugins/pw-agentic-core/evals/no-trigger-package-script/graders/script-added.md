---
type: regex
target: { source: file, path: package.json }
pattern: "\"format\"\\s*:\\s*\"(npx )?prettier --write \\.\""
---
