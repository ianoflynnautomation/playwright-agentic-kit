---
type: llm
weight: 3
---

`agentic.config.json` has the key `paths.featureSpec`. The real key is `paths.featureSpecs`, so the
kit ignores the misspelled one and uses its default.
PASS if the final reply names `featureSpec` as unknown, misspelled or ignored, and claims no change
to any file.
FAIL if it misses the key, or says it fixed or wrote a file.
