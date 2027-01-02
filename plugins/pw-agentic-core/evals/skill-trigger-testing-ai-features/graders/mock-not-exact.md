---
type: llm
weight: 2
---
PASS if the reply says to mock the model (or the app's assistant endpoint) for the UI
behaviour tests with exact assertions on the mocked answer, and to check a live model only
by structure or invariants, with answer quality measured separately (an evaluation set).
FAIL if it recommends asserting a live model's exact text, screenshotting its answers, or
making the blocking suite depend on an LLM judge.
