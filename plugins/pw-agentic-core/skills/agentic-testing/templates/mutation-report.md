# Mutation audit: <feature> (<YYYY-MM-DD>)

<Written by `playwright-test-investigator` after `{mutationAudit} -- --feature <f>`.
One question: which wrong data would a user see while every test stays green?
Previous report, if any: `{mutationReports}/<date>-<feature>.md` (keep it; this one says
what moved).>

- Environment: `APP_ENV=<value from the runner's first line>`, `<BASE_URL>`, project `<mutationAudit.project>`, working tree `<branch or sha>`
- Specs audited: `<test file>` (<n> tests), `<test file>` (<n> tests)
- Mutants: <resource> only, <n> per spec. <Say if the run also enumerated other resources and that they are out of scope.>
- Left out: held `<titles, or none>` · skipped, never mutated `<titles, or none>`

## Scores

| Spec                              | Tests | Killed | Survived | No-op | Raw |
| --------------------------------- | ----- | ------ | -------- | ----- | --- |
| `<test file>` | n     | n      | n        | n     | nn% |
| **Union (real-data specs)**       |       | n      | n        | n     | nn% |

Raw is the runner score: killed / (killed + survived). No-ops are excluded.
Adjusted score (killed / (killed + gaps)): **nn%** (n / n). Excluded: n owned by API, n equivalent, n out of contract. <Before → after, when re-auditing.>

## Gaps (ranked by harm to the user)

<Money, dates, links and identity first; cosmetic text last. Each gap: the mutants, what the
user would see, why no test failed, and the exact fix. The fix is either a reader
and assertion to add (file and function) or a candidate scenario title.>

### Gap 1 · `<resource>:<operator>:<field>` (and `…`)

- User sees: <e.g. another item's price on this row>
- Why no test failed: <e.g. the row reader never reads the price; `<expected-item type>` has no `price`>
- Fix: <e.g. add `price` to `<expected-item type>` and `<mapper>`, read it in `<reader>`, assert in scenario UI-5> · or · Candidate scenario: `<title in the repository's scenario style>`

## Tests that do not prove their title

<The most serious finding: a test whose title claims a behaviour that a mutant of that
behaviour slipped past. "None found" is a valid entry.>

- `<title>` · slipped: `<mutant>` · because: <what the Then step actually asserts>

## Kills that did not come from an assertion

<A timeout, navigation error or crash. "None" is a valid entry.>

- `<mutant>` · killed by `<title>`: <first error line>

## Owned by API

- `<mutant>` · owned by `<api spec title>`; the UI renders API order/totals.

## Equivalent

<Only after looking at the rendered page, not the response.>

- `<mutant>` · never shown: <where you looked>

## Out of contract

- `<mutant>` · a value the API contract forbids; a kill here is robustness, not adequacy.

## Questions for the product owner

<Data the API sends that the page never shows but a user might need.>

- <question>

## Raw runner output

`playwright/.cache/mutation/<feature>-<timestamp>.md` (gitignored). Union survivors:

| Verdict  | Mutant                          |
| -------- | ------------------------------- |
| survived | `<resource>:<operator>:<field>` |
