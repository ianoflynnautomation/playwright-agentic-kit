# Exploration: <charter in one line>

- **Date**: YYYY-MM-DD · **Environment**: environment name / `BASE_URL` · **App ref**: <image tag or commit, if known>
- **Charter**: Explore <target> with <resources> to discover <information>
- **Budget**: <actions used> / <budget> actions · <minutes> min
- **Effort**: design and execution <n>% · bug investigation <n>% · setup <n>%
- **Coverage**: routes, roles, viewports, colour schemes and tours actually exercised
- **Records created**: <prefix and ids, or none> · **Unchecked**: <oracles listed in the probe's `unchecked`, or none>

## Findings

Severity is the user's: **S1** blocks the purpose, **S2** is a wrong result with a workaround, **S3** is a degraded experience, **S4** is cosmetic. The full scale is in the exploratory-testing skill.

HICCUPPS names the oracle when no spec line applies: **H**istory, **I**mage, **C**omparable products, **C**laims, **U**ser expectations, **P**roduct, **P**urpose, **S**tatutes. Write the letter.

### F1 · S2 · <one-line summary in the user's language>

- **Steps** (from a fresh load of `<start URL>`):
  1. …
  2. …
- **Expected**: … (claim: `{specFile}`, or HICCUPPS letter)
- **Actual**: …
- **Reproduced**: 2/2 from a fresh load
- **Oracle**: probe field and value, or the console error
- **Evidence**: `.playwright-cli/<file>.png`, trace path
- **Issue**: `{issueRepository}#<n>`, or "in this report" when there is none

## Questions for the product owner

Behaviour the specs do not settle. Not bugs.

## Environment notes

429s, cold starts, missing seed records: anything that limited the session.

## Candidate scenarios

`{acceptanceTier}` only, for `playwright-test-planner` to accept or reject. Not yet in `{featureSpecs}/`. A lower tier is a recommendation, not a candidate.

- `<title in the repository's scenario style>` · Layer: UI · Why: covers F1; no `{acceptanceTier}` test owns this today
- `<title>` · Layer: API · Why: …

## Recommend for the app repo

- <what to prove> · <lower tier> · <requirement id> · `<the lower-tier test that owns it>` · Why not `{acceptanceTier}`: <one sentence>

## Follow-up charters

- Explore … with … to discover …

## Session notes

Terse, in order: what was tried, what was seen. Enough for someone else to rerun the session.
