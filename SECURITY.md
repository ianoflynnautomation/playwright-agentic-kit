# Security policy

## Supported versions

Only the latest release receives fixes.

## Reporting a vulnerability

Please do not open a public issue. Report it privately through
[GitHub security advisories](https://github.com/ianoflynnautomation/playwright-agentic-kit/security/advisories/new)
with steps to reproduce and the affected version. You should get a reply within a week.

In scope: a way to make the agents or hooks commit, push, read secrets, run against
production or write outside their scope despite the guardrails, and anything in the kit
that exposes credentials. The hooks are a safety net rather than a sandbox, so a report
that depends on disabling them or granting extra permissions is out of scope.
