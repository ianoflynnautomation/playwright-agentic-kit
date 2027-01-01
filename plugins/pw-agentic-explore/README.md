# pw-agentic-explore (optional)

Exploratory testing for [`pw-agentic-core`](../pw-agentic-core/README.md). One chartered, time-boxed
session in a live browser, and one report.

| Part                                                                       | What it does                                                            |
| -------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| [`/explore`](commands/explore.md)                                          | Starts one session for a charter or a feature                           |
| [`playwright-exploratory-tester`](agents/playwright-exploratory-tester.md) | Runs it, confirms each finding and writes the report                    |
| [`exploratory-testing`](skills/exploratory-testing/SKILL.md)               | Charters, heuristics, oracles, a risk catalogue and the report template |

It writes no test and no feature spec. `/cover-spec` and `/test-plan` read the reports in
`paths.explorationReports`, and a candidate scenario enters a spec only after you accept it there.

It is separate because a team can run spec-driven tests without it, and its agent and skill would
still take context in every session. The core hooks hold the agent to its report folder.

## Turn it on

```sh
claude plugin install pw-agentic-explore@playwright-agentic-kit --scope project
```

This installs `pw-agentic-core` too when it is missing. The agent needs `paths.exploreSpec`, which
`/pw-agentic-core:agentic-setup` writes.

To check a page against its design, install `pw-agentic-quality` as well and give `/explore` a
design charter.

## Turn it off

Remove the plugin. Existing reports stay readable.
