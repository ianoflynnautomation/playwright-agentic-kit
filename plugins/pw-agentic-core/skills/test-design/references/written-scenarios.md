# Written scenarios and specs

Read this when the repository keeps written scenarios: a feature spec, test plan,
Gherkin file, Spec Kit or OpenSpec document, or a Markdown plan beside the code. If the
repository defines its own format, its format wins; these are the properties to
preserve inside it.

## Why write scenarios before tests

A written scenario is what a planner writes to, an implementer builds from, a reviewer
checks against, and an investigator consults before deciding whether the app or the
test is wrong. Without one, "is this covered?" is an opinion.

## What each scenario records

- **A stable title that is the test title.** Character for character. A renamed test
  is then a visible drift, and coverage becomes a text comparison.
- **What it covers.** The requirement or acceptance criterion id, or `none` with the
  risk it addresses.
- **Its data.** Seeded record, created per test, or mocked, and why a mock is needed.
- **Its oracle.** Where the expected value comes from, independently of the app.
  Writing the oracle down exposes a test that would re-derive the value from the app's
  own logic.
- **Steps and expected results, separately.** Steps are declarative: no selectors,
  URLs, status codes or field names. Each expected result is one observable outcome and
  becomes one assertion. If the suite mirrors steps in code, each step becomes a
  `test.step` with the same wording.
- **The layer that owns it** (unit, API, UI), so two layers do not both pay for it.

## Lifecycle

Mark each scenario as planned, implemented, on hold for a product decision, or rejected
with a reason.

- A rejection stops the next planner from proposing the same scenario.
- A hold stops anyone from encoding a bug, or a guess, as expected behaviour.

## Findings are evidence, not scenarios

An app bug found while testing goes to the tracker and is linked from the scenario. The
test asserts the correct behaviour and is marked `test.fail()` until the fix lands.

## Drift is a build failure

Run a deterministic check (scenario titles vs `test(` titles, and that each test file
has a spec) in CI or as a lint. An LLM review on top can judge wording, oracle quality
and layer choice, but it must not be the only thing that notices a renamed test.

If the repository links tests back to their scenario (for example, a comment naming
the spec file), the same check verifies the link.
