# The mutation fixture

`/audit` asks whether a feature's UI tests notice wrong data. The runner
(`agentic-mutation-audit`) starts the tests again and again with a different `PW_MUTANT`.
The suite supplies the other half: an automatic fixture that corrupts the response and
reports what it did. The runner knows nothing about your API, so the fixture owns every
detail of its shape.

## What the runner sends

| `PW_MUTANT`                     | The fixture must                                                                                          |
| ------------------------------- | --------------------------------------------------------------------------------------------------------- |
| not set                         | Do nothing.                                                                                               |
| `observe`                       | Change nothing. Record each list resource the page loads and the field paths its items carry.             |
| `<resource>:<operator>`         | Change that resource: `drop-first`, `drop-last`, `duplicate-first`, `reverse`, `empty`, `total-plus-one`. |
| `<resource>:<operator>:<field>` | Change that field in every item: `rotate` or `mangle`.                                                    |

`empty` clears the items and keeps the totals. `rotate` gives each item the next item's
value, so every value stays valid. `mangle` makes a wrong value of the same type: add a mark
to text, move a date by a day, add one to a number, flip a boolean, drop the first element
of a list.

## What the fixture reports

After each test, add one annotation of type `mutation`. Its description is this JSON:

```json
{ "applied": 2, "observed": { "orders": ["status", "total.amount"] } }
```

`applied` counts the responses that really changed. A run where it is 0 everywhere is a
`no-op`, not a survivor. `observed` is needed only for `observe`.

## Shape of the fixture

```ts
responseMutation: [
  async ({ page }, use, testInfo) => {
    const mutant = process.env.PW_MUTANT;
    if (!mutant) return use();
    const report = await installResponseMutation(page, mutant); // page.route + route.fetch
    await use();
    testInfo.annotations.push({ type: 'mutation', description: JSON.stringify(report()) });
  },
  { auto: true },
],
```

- Fetch the real response with `route.fetch()` and fulfil with the changed body, so the
  rest of the response stays real.
- Install it before any test registers its own route. A route added later wins, so a test
  that mocks a state is not affected.
- Skip ids and version fields. No visitor sees them.
- Unit-test the operators. A mutant that changes nothing looks like a gap in your tests.
