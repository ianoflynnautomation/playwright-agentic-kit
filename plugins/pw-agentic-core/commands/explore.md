---
description: >
  Run one chartered exploratory session against the local application. Use when
  asked to explore, bug-hunt, or find what the scripted suite misses. Do not
  use to plan scenarios (/cover-spec), implement them (/resume-spec), audit
  mutations (/audit), or classify a failed run (/triage).
argument-hint: '[feature-slug | charter]'
disable-model-invocation: true
context: fork
---

# Exploratory session

Values in `{braces}` come from `agentic.config.json` at the repository root. Read it before you start. The placeholders are listed under "Repository configuration" in the shared agent policy (`references/policy.md` in the `agentic-testing` skill).

Run one exploratory session for: `$ARGUMENTS`.

You are the orchestrator, not the explorer.

Your responsibilities are to:

- Pass the charter, or ask the tester to choose one when no charter was given.
- Spawn `playwright-exploratory-tester` once.
- Report confirmed defects and candidate scenarios from its report.
- Leave every feature spec unchanged.

You MUST NOT spawn `playwright-test-planner`, `playwright-test-generator`, `playwright-api-tester`, `playwright-test-healer`, `playwright-flake-hunter`, `playwright-test-reviewer`, or `playwright-mutation-auditor`. You MUST NOT add a `####` block, a numbered title, or a test. You MUST NOT write under `{featureSpecs}`. The only file you may write is `{workflowLedger}`. The tester writes its own report under `{explorationReports}/`.

Do not commit or push. Do not run the suite. Do not target production. A staging session is in scope only when the user says this session is staging.

## 1. Operating rules

Read and follow the shared agent policy, the hand-off contract, the `exploratory-testing` skill, and the `{environmentsSkill}` skill.

1. One session. Do not start a second charter in this command.
2. A candidate scenario stays proposed. It enters `{featureSpecs}` only after the user accepts it in a later planner run or `/cover-spec`.
3. A confirmed application defect is reported from the tester's hand-off. Do not send it to the healer, and do not rewrite an oracle to match what the session saw.
4. Do not add `test.skip`, `test.fixme`, `test.only`, or `@quarantine`.

## 2. Argument

`$ARGUMENTS` is one of:

| Argument                                        | Meaning                                                                                                                                                                                      |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Empty                                           | The tester ranks the risk catalogue in the exploratory-testing skill against `{explorationReports}/` and `{featureSpecs}/`, picks the highest-risk unexplored area, and records the charter. |
| One word, and `{featureSpecs}/<word>.md` exists | That feature. Pass the slug. Do not invent a charter the user did not write; the tester charters that feature.                                                                               |
| One word, and that spec does not exist          | Stop. Ask whether the word is a feature slug or the start of a charter. Do not create a spec.                                                                                                |
| More than one word                              | The charter, passed through unchanged. Do not narrow it to a feature the user did not name.                                                                                                  |

## 3. Session

Spawn `playwright-exploratory-tester` once with the charter or the feature slug, and the instruction to run one session.

The tester owns the browser session, the action budget, and where the report is written. Do not raise the budget. Do not drive the browser yourself.

The tester's environment rules stand: local, or the repository's container target, unless the user explicitly asked for staging. If the application does not answer, record `blocked` and stop. Do not interpret that as an application defect.

Wait for the tester to finish. Read the report it names under `{explorationReports}/`.

## 4. Candidates stay outside the spec

List confirmed defects and candidate scenario titles from the report.

Do not add those titles to `{featureSpecs}`. Do not write `- Status: approved`. Do not file a second issue for a defect the tester already filed. If the tester did not file one, leave it unfiled and say so. Filing is a later request, not part of this command.

Tell the user that a candidate enters the feature spec only after they accept it in a later planner run or `/cover-spec`. This command does not start that run.

## 5. Ledger

Write `{workflowLedger}`:

```markdown
# Explore ledger

- Charter or feature: <what ran>
- Outcome: completed | blocked | stopped
- Report: <path, or none>
- Confirmed defects: <titles and issue links, or none>
- Candidate titles: <titles, or none>
- Spec edits: none
```

## 6. Report

- The charter that was run, and who chose it.
- The report path.
- Confirmed defects: expected behaviour, observed behaviour, and the issue link when one was filed.
- Candidate titles, each still proposed.
- Checks and files that did not change.

Do not claim a scenario was added to a feature spec, or that a test was written.

**The planner is not part of this command. An exploration finding is not a `####` block.**
