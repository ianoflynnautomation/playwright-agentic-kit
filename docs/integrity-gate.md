# The integrity gate

`agentic gate` answers one question about a change: does it make the tests weaker? It compares the
working tree, committed or not, with the point where the branch left its base. It reads text and
git only, so it needs no browser and takes under a second.

```sh
npm run agentic -- gate --base origin/main
```

## What it reports

`weaker` means the change lowers what the suite proves. `review` means it may, and a person decides.

| Rule                                                              | Level                                                 | Meaning                                                                                       |
| ----------------------------------------------------------------- | ----------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `assertion-removed`                                               | weaker                                                | An assertion is gone and nothing took its place                                               |
| `assertion-loosened`                                              | weaker                                                | A less exact matcher, a pattern in place of a value, or fewer arguments                       |
| `hides-a-failure`                                                 | weaker                                                | A new skip, `.only`, `@quarantine`, sleep, `networkidle`, `force: true` or retry              |
| `timeout-raised`                                                  | weaker                                                | A literal timeout went up                                                                     |
| `no-assertion`                                                    | weaker                                                | A new or changed test asserts nothing                                                         |
| `not-proven`                                                      | weaker                                                | With `--evidence`: no recorded red and green run matches this version of the test             |
| `test-removed`                                                    | weaker, or review when its scenario went too          | A test is gone                                                                                |
| `block-changed`                                                   | weaker, or review when approved again                 | `Covers`, oracle, steps or expected results of an approved or tested scenario changed         |
| `block-removed`                                                   | review, or weaker when its approval is still recorded | An approved or tested scenario is gone                                                        |
| `unapproved-test`                                                 | weaker                                                | A new test has no approved scenario                                                           |
| `gate-config-changed`                                             | weaker                                                | `paths`, `gate`, `specCheck` or `project.repeatEach` changed, so the checks may see less      |
| `approval-added`, `approval-removed`                              | review                                                | Confirm that a person decided this                                                            |
| `expected-value-changed`, `expected-data-changed`                 | review                                                | An expected value or a shared constant changed. Text cannot show whether the new one is right |
| `assertion-replaced`, `assertion-moved`, `step-without-assertion` | review                                                | The proof may have moved, or may be gone                                                      |
| `timeout-added`                                                   | review                                                | A literal timeout in a file that had none                                                     |

## Approvals

`agentic approve orders UI-14` records that the user approved a scenario. The record is a hash of
its title, `Covers`, oracle, steps and expected results, in `paths.approvals` (one JSON file for each
feature). Editing any of those parts ends the approval, and `spec:check` then fails for a scenario
that has a test. So nobody can change an oracle to fit a broken product without a second approval
that shows in the pull request.

Anyone who can push can also run `approve`. The control is the review of that folder, so give it
owners in `.github/CODEOWNERS`:

```text
/specs/approvals/     @your-org/product-qa
/agentic.config.json  @your-org/product-qa
/.github/             @your-org/product-qa
```

GitHub only asks for that review when the branch's ruleset has "Require review from Code Owners".
Nobody can approve their own pull request, so a repository with one maintainer has to leave that
setting off or allow a bypass. The folder then shows the decision but does not enforce it.

## In CI

`--strict` fails on a `weaker` finding. A base it cannot find is an error (exit 2), never a clean
result.

```yaml
- uses: actions/checkout@v7
  with:
    fetch-depth: 0 # the gate needs the commit the branch started from
- run: npm run agentic -- gate --base "$BASE_SHA" --strict
  if: github.event_name == 'pull_request'
  env:
    BASE_SHA: ${{ github.event.pull_request.base.sha }}
```

Leave `--strict` out at first if you want to read its findings on real pull requests.

When a `weaker` finding is right, such as a check removed with its feature, a person accepts it:

```sh
npm run agentic -- accept 1a2b3c4d --base origin/main --reason "The banner was removed in #512"
```

That writes `accepted/<id>.json` under `paths.approvals`, where the same owners review it. It counts
only in the change that adds it. The same weakening later needs its own: delete the old file first.

## Evidence

An agent that says a test failed first and then passed five times may be wrong. `prove` runs the
test itself and records what happened in `paths.evidence`:

```sh
npm run agentic -- prove orders "shopper should see the order total" --red     # assertion broken on purpose
npm run agentic -- prove orders "shopper should see the order total" --green   # assertion restored
npm run agentic -- gate --base HEAD --evidence
```

- **Red** counts only when an assertion failed, in a step the scenario lists as an expected result
  (any step when `specCheck.stepAgreement` is `off`). A timeout or a setup error does not count.
- **Green** needs `project.repeatEach` passes with no retries.
- Editing the test makes its evidence out of date. Editing a page object does not.

The files are local and gitignored, so `--evidence` is for the machine that ran the tests. It stops
mistakes, not a person who edits the file.

## Limits

- It reads code without a TypeScript parser, so an unusual layout can hide an assertion. Helpers
  count as assertions when their name matches `gate.assertionHelper`.
- It judges matchers by a fixed table. It cannot tell whether an expected value is right, or whether
  a new locator still points at the right element. The reviewer does that.
- It does not see a helper that was deleted, or a timeout held in a constant.
