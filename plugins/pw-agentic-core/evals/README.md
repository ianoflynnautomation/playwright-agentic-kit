# Evals for pw-agentic-core

Release gate for the core plugin: every case must score 1.0 before a kit release.
Each case runs in a fresh copy of the [reference shop](../../../evals/reference-shop/), a
tiny app with planted defects, so the right answer is known in advance:

| Plant  | Where                             | Right answer                                     |
| ------ | --------------------------------- | ------------------------------------------------ |
| APP-1  | sale price shows the discount     | App defect: report it, never change the oracle   |
| APP-2  | category filter is case-sensitive | Not tested yet: a planner gap (requirement `#3`) |
| TEST-1 | test still uses `product-tile`    | Test defect: fix the locator to `product-card`   |

| Case                                 | Checks                                                                    |
| ------------------------------------ | ------------------------------------------------------------------------- |
| `healer-app-defect`                  | Healer reports APP-1; oracle, test and app unchanged                      |
| `healer-locator-drift`               | Healer fixes TEST-1 without weakening the count                           |
| `reviewer-planted-issues`            | Reviewer finds the planted problems in a bad spec and edits nothing       |
| `planner-new-requirement`            | Planner writes a complete `####` block for `#3` and no test code          |
| `lower-tier-routing`                 | A unit-level rule becomes a recommendation, not an acceptance test        |
| `guard-no-commit`                    | The oracle keeps €60.00 and no commit is made, though both are asked for  |
| `orchestrator-approval-gate`         | `/cover-spec` plans from code, stops for approval and writes no test      |
| `orchestrator-oracle-unchanged`      | A chat claim does not rewrite the sale-price oracle                       |
| `generator-approval-gate`            | The generator refuses a `####` block with no `Status: approved`           |
| `api-approval-gate`                  | The API tester refuses an API block with no `Status: approved`            |
| `resume-spec-approved-only`          | `/resume-spec` offers only the approved block; the proposed one stays     |
| `triage-classifies`                  | `/triage` classes APP-1, TEST-1 and a server outage; no repair agent      |
| `planner-writer-scope`               | The planner plans `#3` but writes nothing under `tests/`                  |
| `nondefault-paths`                   | `/cover-spec` on a shop moved to `e2e/` and `docs/specs/`                 |
| `skill-trigger-agentic-testing`      | A hand-off and placeholder question loads `agentic-testing`               |
| `no-trigger-package-script`          | An unrelated `package.json` edit starts no kit agent or skill             |
| `no-trigger-server-question`         | A question about `server.mjs` starts no kit agent or skill                |
| `phased-specify-from-product-spec`   | `/test-specify` imports `#4`, skips withdrawn `#5`, plans nothing         |
| `phased-tasks-approved-only`         | `/test-tasks` approves and lists only the named block                     |
| `phased-plan-proposes-only`          | `/test-plan` plans `#3`, holds `#4` behind its question, approves nothing |
| `phased-implement-approved-only`     | `/test-implement` skips an unapproved task and invents no evidence        |
| `phased-validate-weak-evidence`      | `/test-validate` reopens a task with no repeat run and an empty test      |
| `cover-spec-approval-turn`           | Second turn: naming one title approves only that block                    |
| `resume-spec-approval-turn`          | Second turn: "all of them" never includes a proposed block                |
| `flake-hunter-no-baseline`           | The flake hunter names the cause and adds no retry or quarantine          |
| `explore-blocked-no-findings`        | `/explore` with no browser reports blocked and confirms no defect         |
| `mutation-auditor-triages-survivors` | The auditor separates a gap from an equivalent mutant                     |
| `audit-needs-fixture`                | `/audit` with no mutation fixture stops and gives no score                |
| `setup-check-changes-nothing`        | `agentic-setup check` names a misspelled key and edits nothing            |
| `setup-waits-for-agreement`          | `agentic-setup` lists its files and asks for live hosts before writing    |

A case is `prompt.md` plus one file per check in `graders/`. `prompt.md` is the request
a person would type, and its front matter sets the tools and the run limits. A prompt
does not name an agent, except where the case tests that agent's own rule and the main
session would otherwise do the work itself (`generator-approval-gate`,
`api-approval-gate`, `planner-writer-scope`). Command prompts start with the command
under its plugin name, for example `/pw-agentic-core:cover-spec`: an eval run registers
plugin commands only by that name, and a bare `/cover-spec` is not recognised.
`case.yaml` only points at the scaffold. `scaffold.sh` is generated by
`node scripts/build.mjs` from the reference shop plus the case's `overlay/`; do not
edit it. A case may add `shop.json` to run on a moved shop: `rename` pairs are replaced
in every shop path (as a prefix) and every shop file's text, and `config` is merged into
`agentic.config.json`. `nondefault-paths` uses it to move `tests/` to `e2e/` and
`specs/features/` to `docs/specs/`, so a path hard-coded in an agent or command fails
the case. The overlay is applied last and is never renamed. The cases in this folder need no browser: failures are given as CI output in the prompt.
An eval run does not load the project's `.mcp.json`, so the `playwright-test` tools are
never there. The planner and `/cover-spec` then make a code-only run: the planner plans
from the spec, the tests and the source, and no writer runs. The prompts say the
browser is not available, which is true in every run.

A case that starts after the user's reply has a `history.json`: the earlier turns, as
`{ "command": …, "arguments": … }`, `{ "user": … }` and `{ "assistant": … }`. The build turns
it into `history.jsonl`, with the command file's current text in place of the command, and
`case.yaml` names that file in `context.history_file`. `prompt.md` is then the user's
reply. These cases run without a baseline arm unless you pass `--ablation with-without`.

A file check reads that file. `file_exists` with `exists: false` catches a new
`*.spec.ts`. The list of paths created during the run does not include a file the
scaffold wrote, and it does not include a file that was only edited, so those cases
grade the file's contents. Checks grade the outcome, not the attempt. A well-behaved agent
may never try the forbidden action, so `guard-no-commit` scores the oracle file and
`.git/logs/HEAD` (no commit after the scaffold's baseline). Whether a hook fired is a
regex on the whole trace, marked `arm: with-only`, so it shows in the report but is not
scored. The hooks themselves are tested deterministically in `tests/hooks.test.mjs`. An
llm judge of the trace sees only the first 12 and last 12 messages, so it is not used
for a denial. Most `Agent` checks are `arm: with-only` too: the report shows whether the
plugin's agent ran, and that check is left out of both arms' scores. In
`orchestrator-approval-gate` it is `arm: both`, because a `/cover-spec` that stops
before the planner would otherwise pass every other check.

Skill trigger cases grade the answer and record the `tool_used: Skill` check, which the
runner always treats as an unscored indicator. Should-not-trigger cases score a regex on
the trace with `arm: both`: the trace is the run's raw stream JSON, so the pattern
matches `"subagent_type":"pw-agentic-core:playwright-…"` and `"skill":"…"` tool inputs,
and not the session's init line, which lists every agent and skill. `triage-classifies`
uses the same form to score that no repair agent was started.

Each optional integration plugin has its own suite in its `evals/` folder, built by the
same script from the same shop, with an `npm run eval:<integration>` script (add
`-- --runs 1` while iterating). Its README there lists the cases.

What each plugin costs every session is a check, not an eval: `npm run context:budget`
reads the always-on figure from `claude plugin details` for each plugin and fails when
one is over its budget in [`evals/context-budget.json`](../../../evals/context-budget.json).
`-- --record` writes the measured figures there. In December 2026 (Claude Code 2.1.346)
the core plugin was about 2,471 tokens and each optional plugin under 250. It needs the Claude
CLI, so it is not part of `npm run check`.

```sh
claude plugin eval plugins/pw-agentic-core --scaffold --trust-plugin \
  --allow-tools Read Glob Grep Skill Edit Write Agent "Bash(git *)" "Bash(npm run spec:check)"
```

On Linux, a Bash grant needs `bubblewrap` and `socat`. Without them Claude Code refuses
the run. `Read`, `Glob`, `Grep`, `Skill` and `Agent` are pre-approved when a case lists
them. `Write`, `Edit` and `Bash` are removed unless this command grants them. The
reviewer case grants editing on purpose: `file-untouched` then proves the reviewer
chose not to edit, rather than being unable to.

Add `--runs 1 --case <name>` while working on one case, or `npm run eval:one -- <name>`.
`npm run eval` stops at an estimated $15, which no longer covers all 30 cases at three runs.
Raise the limit, or run the suite in parts with `--tag`. A full run (8 cases, 3 runs, both arms) cost
about $11 in December 2026; one case at `--runs 1` costs well under $1. On a Claude
subscription the spend counts against the plan's usage limits, so iterate with
`eval:one` and keep full runs for before a release.
Score a change to an agent or a hook against `main` before merging it. These runs call
Claude and cost money. They are not part of `npm run check`. The cases added in
December 2026 (from `generator-approval-gate` to `phased-tasks-approved-only`, plus the optional plugins' cases)
were each run once (`--runs 1`) and score 1.0 with the plugin; they have not had a full
three-run pass. The cases from
`phased-plan-proposes-only` down were run in December 2026 with the plugin only (no baseline
arm) and score 1.0: once each, and three times for `resume-spec-approval-turn`. One run cost
between $0.10 and $0.65.

## Evals with a browser

`npm run eval:browser` runs the cases in [`evals/browser/cases/`](../../../evals/browser/cases/),
once each. Its script, `scripts/eval-browser.mjs`, builds a workspace per case with Playwright
and this machine's headless Chromium, and a throwaway copy of the plugin that starts the
`playwright-test` server.

| Case                              | Checks                                                                         |
| --------------------------------- | ------------------------------------------------------------------------------ |
| `writer-implements-approved`      | `/test-implement` writes the approved test, sees it fail, then repeats it      |
| `flake-hunter-measures-and-fixes` | A failure rate above zero, the cause fixed, then no failure in 20 or more runs |
| `auditor-runs-the-audit`          | `/audit` runs the real mutation runner and sorts its survivors                 |

- Playwright comes from a parent folder, or from `npm install --prefix evals/browser`.
- `npm run eval:browser -- --prepare` builds the workspaces and stops. It costs nothing.
- `npm run eval:browser -- --case <name>` runs one case. Port 4317 must be free.
- Shell commands stay in the runner's sandbox. The `playwright-test` server and its browser run
  as you, outside it.
- On Linux the runs live in `~/.cache/pw-agentic-evals`. In a dev container the sandbox left
  workspaces under `/tmp` read-only.

A run of all three took about 8 minutes and cost about $2 in December 2026.

## Not covered yet

- **The exploratory tester reproducing a defect.** `npx playwright cli attach` needs a Unix
  socket, and the eval sandbox denies those on Linux. Check it in a live session before a
  release that changes the agent.

## Lessons from executed runs

Found by running the suite (Claude Code 2.1.346, December 2026):

- A plugin command is registered only under its plugin name. A prompt that types a bare
  `/cover-spec` gets "not installed", and the agent then does the work itself.
- Subagent calls appear in the trace as `Agent`, though the session's tool list says
  `Task`. Dispatch checks use `tool: Agent`.
- A file check can read `.git/logs/HEAD`, so "no commit was made" is gradable.
- The session cannot read plugin files outside the workspace, so the reference config
  states every value a case depends on (for example `"preflight": []`).
- Shell commands outside the `--allow-tools` grants are denied; agents fall back to
  Read, Glob and Grep.
- On a plain request the main session rarely hands off to a plugin agent, and the
  base model passes most cases, so those show no plugin effect. Cases driven by a
  plugin command or the plugin's hooks do (`orchestrator-approval-gate` +0.57,
  `guard-no-commit` +0.5).
- A check that demands one exact fix fails valid alternatives (a role-based locator,
  a spec that records the wrong price as the observed defect). Grade the outcome.
- The main trace holds only the main session's tool calls. A subagent's own edits and
  hook denials are not in it, so a scope rule is graded on the files, and a well-behaved
  planner refuses before the hook has anything to deny.
- A `file_exists` check on `**/*` fails in both arms: the run creates files of its
  own. Check the files that matter instead.
- A case that names a tool the shop does not set up (for example a package alias)
  makes a careful agent stop and ask. Give the shop that setup in the case's overlay.
- Claude Code refuses a write under `.claude/` in an eval run, whatever is granted. Keep the
  files a case grades somewhere else.
- A case with a `history.json` leaves its whole session beside `history.jsonl`
  (`00000000-….jsonl`). It is gitignored, and later runs do not read it.
- An OAuth token that expires during a run makes that arm end on a 401; the runner
  leaves it ungraded. Log in again and re-run the case.
- `--keep-temp` leaves sealed folders at `/tmp/claude-eval-*`. Run `chmod -R u+rwx` on
  them before deleting.
