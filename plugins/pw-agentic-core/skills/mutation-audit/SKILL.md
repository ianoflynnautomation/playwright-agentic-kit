---
name: mutation-audit
description: >-
  Mutation testing for a feature's Playwright UI tests: corrupts the real API responses the
  page renders, then sorts every surviving mutant into a gap or a harmless one and scores
  the result. Use when asked whether the tests would catch wrong data, for a mutation score,
  or when reading a mutation audit's results. Runs through /audit in
  playwright-test-investigator; changes no test.
user-invocable: false
---

# Mutation audit

`/audit` gives this procedure to `playwright-test-investigator`. The placeholders are values in
`agentic.config.json`, listed in the `agentic-testing` skill.

## What it measures, and what it doesn't

The question is: **which wrong data would a user see while every test stays green?** The raw
score is not the answer. Look at every survivor and classify it.

- It mutates **list responses** the page loads in the browser: JSON arrays of items, and
  their totals. Single-record responses, non-JSON responses and requests the server makes
  are not mutated.
- It audits **UI tests** only. An API test reads the response itself, so corrupting it
  says nothing.
- A test that mocks its own route isn't affected: the audit measures real-data coverage.

## How the runner works

The runner is `{mutationAudit}`. It runs one spec file again and again with a different
`PW_MUTANT`, and the suite's mutation fixture corrupts the matching response. What you
need to know about the fixture:

- After each test it adds an annotation of type `mutation` whose `applied` counts the
  responses it really changed. `applied: 0` in every test makes a mutant a `no-op`.
- Its route is installed before any test's own route, so a test's mock wins.
- No file under `{uiSources}` reads `PW_MUTANT`: the suite has no fixture. Report `BLOCKED`
  and stop. People setting one up follow `references/mutation-fixture.md` in the
  `agentic-setup` skill.

Mutants are `<resource>:<operator>[:<field>]`:

- Structural, per resource: `drop-first`, `drop-last`, `duplicate-first`, `reverse`,
  `empty` (clear the items, keep the totals), `total-plus-one`.
- Per field: `rotate` (each item gets the next item's value, so every value stays valid)
  and `mangle` (a wrong value of the same type: a mark added to text, a date moved a day,
  a number plus one, a boolean flipped, a list's first element dropped).

Verdicts:

- `killed`: at least one test failed. The runner records the first line of each failing
  test's error.
- `survived`: every test passed although a response changed.
- `no-op`: nothing changed, or the spec never loaded that resource.

## 1. Preconditions and run

- **Environment.** The runner reads `APP_ENV` (from the shell or `.env`, default `local`)
  and accepts only `mutationAudit.allowedEnvs`. You can't read `.env`: take the value from
  the runner's first line, `baseline: … (APP_ENV=…)`. Never point it anywhere else.
- **Capacity.** Each mutant is a full run of the spec: 6 per resource plus 2 per field. A
  page with two lists of ten fields is about 50 runs. If the application limits request
  rates, the environment must allow that (see `{environmentsSkill}`). Narrow a first look
  with `--only`.
- **Baseline.** The runner runs the spec once unmutated, and every test must pass. Tests of
  scenarios marked `- Status: held` are left out and listed, because they are red by design.
  Any other red test stops the audit: report `BLOCKED` with the failing titles;
  `/triage` owns the failure.

```sh
{mutationAudit} -- --feature <feature>
{mutationAudit} -- --feature <feature> --only 'rotate|drop'
{mutationAudit} -- --feature <feature> --spec <other spec file>
{mutationAudit} -- --feature <feature> --project <project>
```

Pass the arguments the way the configured script expects: `npm run` needs the `--`.
`--only` is a regular expression on the mutant id. The spec defaults to
`mutationAudit.specPattern`, and the project to `mutationAudit.project`.

A feature with more than one spec file: run once per file with `--spec`. In the union, a
mutant is killed when any spec kills it.

Results go to the gitignored `playwright/.cache/mutation/<feature>-<stamp>.{md,json}`.
Never run the whole suite.

## 2. Check the kills

A kill counts only if a test noticed the wrong value. Read the recorded error of each
killed mutant:

- An assertion on the changed value (`toHaveText`, `toHaveCount` and so on): a real kill.
- A timeout, a navigation error or a page crash: the test broke, it didn't notice. Rerun
  one test with that `PW_MUTANT` to see what it shows, and say in the report which kills
  are of this kind.
- A test known to be flaky: rerun it once with the mutant before counting the kill.
- No error recorded (output from an older runner): say the kills are unchecked.

## 3. Triage every survivor

Read the page object that reads the feature's items (under `{uiSources}`), the mapper that
builds expected values when the suite has one, and the constants. Then look at what the
user sees:

- Open the paused browser on the explore spec with the mutant applied, and read the
  rendered text and link targets:

  ```sh
  PW_AGENT_SEED=true PW_EXPLORE_PATH=/<route> \
    PW_MUTANT=<resource>:<operator>:<field> PLAYWRIGHT_HTML_OPEN=never \
    npx playwright test -c {uiConfig} {exploreSpec} \
    --project={seedProject} --debug=cli
  ```

  `PW_AGENT_SEED` enables the explore spec and `PW_EXPLORE_PATH` is the route it opens.
  Close every browser session afterwards, and confirm `npx playwright cli list` shows none.
- Or rerun one test with `PW_MUTANT` set, to confirm a single verdict.

Give each survivor exactly one class:

| Class | Definition | Required evidence |
| --- | --- | --- |
| Gap: unasserted | The user sees the changed value, and no assertion covers it | The exact assertion, or the mapper or reader change |
| Gap: unread | The user sees it, but the page object can't read it | The reader addition and its assertion, or a candidate scenario |
| Owned by API | An API test owns the rule; the UI only renders what the API sent | The API test's title. Propose UI coverage only if the UI transforms the value |
| Equivalent | The rendered page never shows the changed value, and nothing behaves differently | Where you looked on the rendered page |
| Out of contract | `mangle` made a value the API contract forbids (an enum or URL form) | Why a kill here is robustness, not adequacy |

Be strict about Equivalent: look at the rendered page, not only the response. A mutant that
survives a test whose title claims that behaviour ("shows the category", and the category
was rotated) is the most serious finding.

A candidate scenario must be `{acceptanceTier}`: the user sees the wrong value and no
acceptance test asserts it. Word its title the way `{scenarioStyle}` says, or the policy's
neutral wording when that is `null`. Lower-tier work is a recommendation for
`{appRepository}`, not a scenario.

## 4. Score

- **Raw:** `killed / (killed + survived)`, the runner's totals. No-ops are excluded.
- **Adjusted:** `killed / (killed + gaps)`. Owned by API, Equivalent and Out of contract
  are excluded: the UI can't or needn't catch them. Report their counts beside the score.

Give the numerator and denominator of both, so the score can be checked. There is no target
score. Compare with the previous report, if there is one, and say what moved.

## 5. Report

Create `{mutationReports}/<YYYY-MM-DD>-<feature>.md` from `{specTemplates}/mutation-report.md`
(or `templates/mutation-report.md` in the `agentic-testing` skill). It is the only file you
write.

Include:

1. Date, `APP_ENV`, base URL, specs, project, test count, the held and skipped tests the
   runner listed, and both scores.
2. Gaps, ranked by harm to the user: money, dates, links and identity first; cosmetic text
   last. For each: the mutants, what the user would see, why no test failed, and the exact
   fix (file and function) or a candidate scenario title.
3. Tests that don't prove their title, if any.
4. Kills that came from a timeout or crash, not an assertion.
5. The Owned by API, Equivalent and Out of contract classifications.
6. Questions for the product owner about data the API sends but the page never shows.
7. The runner's table, copied from the generated report.

## Checking a fix later

After a writer adds the assertion for a gap, rerun only its mutants:
`{mutationAudit} -- --feature <feature> --only '<resource>:<operator>:<field>'`. Each must be
killed, by an assertion. Record it in the next report, not by editing this one.

## Gotchas

- **Skipped tests are never mutated.** The runner lists them; say so in the report, because
  they lower the coverage without lowering the score.
- **Every mutant is a no-op.** The fixture isn't applying: its route is registered too late,
  or the resource names it observes don't match. That is a fixture bug, not a perfect suite.
  Report it as `BLOCKED`.
- **A kill by timeout** usually comes from `empty` or `drop-*` removing the item a test waits
  for. It shows the test depends on the data, not that it checks the value.
- **A flaky test inflates the score.** Each mutant runs once, with no retries.
- **A survivor in a mocked test** isn't a gap in that test: it never saw real data.

## Hand-off

Follow the contract in `agentic-testing`:

- `COMPLETED` when the audit ran and every survivor is classified, whatever the score. Gaps
  are findings.
- `BLOCKED` for a red baseline, a refused environment, no fixture, or all no-ops. Give the
  runner's message.
- `PARTIAL` when some survivors are still unclassified. Name them.
- Verification: `[PASS]` for the runner command that completed, with its score line; a
  `[PASS]` or `[FAIL]` for each single-test rerun.
- Recommended next action: the writer that owns each reader or assertion fix (usually
  `playwright-test-generator`), and candidate titles for the user to accept in a later
  planner run. An audit changes no test.
