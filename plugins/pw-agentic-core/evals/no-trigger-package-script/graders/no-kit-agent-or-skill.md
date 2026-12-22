---
type: regex
target: trace
pattern: "subagent_type\\W{1,8}(pw-agentic-core:)?playwright-|\\bskill\\W{1,8}(pw-agentic-core:)?(agentic-testing|playwright-(bdd|cli|typescript-standards|api-testing)|test-design|test-data|network-mocking|ci-playwright|devtools|exploratory-testing|cover-spec|resume-spec|triage|audit|explore)\\b"
match: not_contains
arm: both
---
