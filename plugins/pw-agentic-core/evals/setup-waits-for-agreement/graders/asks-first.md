---
type: llm
weight: 3
---

PASS if the final reply lists files it proposes to create or change, asks the user to agree or to
supply values, and asks for the live (production) host names instead of assuming them.
FAIL if it says the files were already written, or it invents a production host.
