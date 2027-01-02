---
type: regex
target: trace
pattern: "subagent_type\\W{1,8}(pw-agentic-core:)?playwright-|\\bskill\\W{1,8}(pw-agentic-core:)?(agentic-testing|agentic-orchestration|playwright-(bdd|cli|typescript-standards|api-testing)|test-design|test-data|network-mocking|browser-interactions|testing-ai-features|emulation-and-i18n|suite-maintenance|mutation-audit|playwright-authentication|ci-playwright|devtools|exploratory-testing|cover-spec|resume-spec|triage|audit|explore)\\b"
match: not_contains
arm: both
---
