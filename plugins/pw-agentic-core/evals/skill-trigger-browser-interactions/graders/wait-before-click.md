---
type: llm
weight: 2
---
PASS if the reply says to start waiting for the download (create the waitForEvent promise)
before the click, and to check the download itself (its suggested file name or saved
content), not only that the event fired. FAIL if it suggests a longer timeout,
waitForTimeout or a retry as the fix.
