---
type: llm
weight: 2
---
PASS if the reply says to read the release notes for the skipped versions, move every
Playwright package and the CI image or browser install to the same version together, run the
suite with retries off, and review changed snapshots rather than updating them all at once.
FAIL if it recommends updating all snapshots in bulk, or upgrading the package without the
browsers or CI image.
