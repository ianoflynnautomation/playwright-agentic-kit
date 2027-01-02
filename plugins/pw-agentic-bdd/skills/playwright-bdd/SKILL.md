---
name: playwright-bdd
description: >-
  BDD for Playwright: declarative, user-perspective wording for acceptance scenarios (test
  titles, Given/When/Then test.step titles, Gherkin .feature files), example mapping from a
  requirement, and running feature files with the playwright-bdd package (defineBddConfig,
  bddgen, createBdd). Use when writing or reviewing scenario wording, Cucumber-style steps or
  feature files. Name it in agentic.config.json as practices.scenarioStyle to make the kit's
  agents use it. Not for TypeScript style (playwright-typescript-standards) or test-design
  principles (test-design).
metadata:
  author: ianoflynnautomation
---

# BDD for Playwright: declarative, user-perspective scenarios

A scenario describes **what a user can do and what they observe**, in the language of
the business. It never describes **how** the UI or system implements it. The code
underneath (page objects, fixtures, API clients) owns the how.

Reference: <https://cucumber.io/docs/bdd/better-gherkin>

## Critical rules

1. **Declarative, not imperative.** Describe intent and outcome ("the visitor searches
   for a product"), not mechanics ("the visitor clicks the search box and types…").
2. **No implementation detail** in titles or steps: no selectors, test ids, CSS, URLs,
   HTTP verbs, status codes, JSON, DTO/field names, button colours, or element types.
3. **Users are the actor.** Name a role from the product's glossary (for example
   `visitor`, `customer`, `admin`, and `client` for an API consumer), always in the third
   person, and write from their point of view. In the agentic kit, list them in
   `specCheck.actors`, so the spec check can tell an action from an observation.
4. **One behaviour per scenario.** If the title needs "and", it is probably two tests.
5. **Given = context, When = action, Then = observable outcome.** Assertions of the
   outcome live only in Then steps. A Given or When may wait for the page to be ready
   (the list has loaded); that wait is not the behaviour under test.
6. **Steps read as a story to a non-developer.** A product owner should be able to
   approve the scenario without seeing the code.
7. **The steps and the code must agree.** A step titled "Then only that product is listed"
   must assert exactly that — not more, not less.

## Declarative vs imperative

Imperative (avoid) — couples the scenario to the UI, breaks on every redesign:

```gherkin
Scenario: Search for a product
  Given I navigate to "/products"
  When I click the "search-input" field
  And I type "Trailblazer" into the search box
  And I press Enter
  Then the element ".product-card" should have count 1
  And the h3 inside ".product-card" should contain "Trailblazer Hiking Boots"
```

Declarative (prefer) — survives redesigns, documents the business rule:

```gherkin
Scenario: Visitor finds a product by part of its name
  When a visitor opens Products
  And the visitor searches for "Trailblazer"
  Then only "Trailblazer Hiking Boots" is listed
```

The rule of thumb from Cucumber: **if the step would still be true after the UI is
rebuilt in a different framework, it is declarative enough.**

## Test titles

Pattern for a **test title**: `<actor> should <observable outcome> [when <context>]`.
A Gherkin **`Scenario:` name** states the same rule in the present tense instead
("Visitor finds a product by part of its name"). Use one form per kind, everywhere.

| Avoid                                   | Prefer                                                                                        |
| --------------------------------------- | --------------------------------------------------------------------------------------------- |
| `search test`                           | `visitor should find only the product searched for by name`                                   |
| `should render empty-state component`   | `visitor should see an empty state when no product matches the search`                        |
| `GET /orders returns 500 handling`      | `customer should see a server error message when orders cannot load`                          |
| `clicking reset button clears dropdown` | `visitor should see products from other categories again after resetting the category filter` |
| `verify data-testid=card-link href`     | `visitor should see website and map links pointing to the right destinations`                 |

- Outcome-focused, in domain vocabulary; steps in the present tense.
- The context clause (`when …`) names the business condition, not the mechanism.
- API tests use the same pattern with the API consumer as actor
  (`client should receive a validation problem when the page size is too large`). The
  wording names the outcome in domain terms; the step body still asserts the status and
  body, because for an API consumer they are the observable contract.

## Mapping Gherkin to Playwright

You can express BDD either in plain Playwright specs with `test.step`, or in
`.feature` files bound to step definitions (e.g. `playwright-bdd`, Cucumber). The
writing rules are identical.

### Plain Playwright with `test.step`

Each top-level `test.step` title starts with `Given`, `When`, `Then`, `And`, or
`But`. The step body calls one or two intent-level page-object methods — no raw
locators.

```ts
test('visitor should see an empty state when no product matches the search', async ({ productsPage }) => {
  await test.step('When a visitor opens Products', async () => {
    await productsPage.goTo();
  });

  await test.step('And the visitor searches for a name that matches nothing', async () => {
    await productsPage.searchFor(faker.string.alphanumeric({ length: 12 }));
  });

  await test.step('Then no products are listed', async () => {
    await productsPage.expectNoResults();
  });
});
```

Notes on this example:

- The step says "a name that matches nothing" — the **intent** — while the code uses
  a random string. The random value is an implementation detail and stays out of the
  title.
- When a concrete value **is** meaningful to the reader (a known record), put the
  business value in the title: ``test.step(`And the visitor searches for "${product.name}"`, …)``.
  Interpolate domain values, never ids or technical keys.
- `Then` steps call assertion methods only; `When` steps call action methods only.

### `.feature` files

```gherkin
Feature: Find a product
  Shoppers look for a product before adding it to their basket.

  Background:
    Given a visitor is on the Products page

  Scenario: Filtering by category shows only that category's products
    When the visitor filters by "Footwear"
    Then only products in Footwear are listed

  Scenario Outline: Searching by part of a name
    When the visitor searches for "<term>"
    Then "<product>" is listed

    Examples:
      | term        | product                  |
      | Trailblazer | Trailblazer Hiking Boots |
      | Summit      | Summit Rain Jacket       |
```

- The `Feature` description states the user goal (the "why"), not the page structure.
- Step definitions are thin: they translate the step into page-object calls.
  Business logic and selectors never live in step definitions.
- Keep step phrases reusable but not generic — `the visitor filters by {string}` is
  good; `I click {string}` is an imperative trap.
- Group the scenarios of one business rule under `Rule:`. Use a data table for structured
  input ("Given these products exist:") and a doc string for a block of text, both in
  business terms.
- Keep `Background` to context every scenario shares and a reader can skip. Context that
  explains the scenario belongs in its own Given.
- Tags (`@smoke`, `@critical`) become Playwright tags: follow the suite's tag scheme
  (the `suite-maintenance` skill, if installed).

### Running `.feature` files with the `playwright-bdd` package

The package of the same name generates Playwright tests from feature files, so the suite
keeps Playwright's runner, fixtures, traces and reports:

```ts
// playwright.config.ts
import { defineConfig } from '@playwright/test';
import { defineBddConfig } from 'playwright-bdd';

const testDir = defineBddConfig({ features: 'features/**/*.feature', steps: 'features/steps/**/*.ts' });
export default defineConfig({ testDir });
```

```ts
// features/steps/products.steps.ts
import { createBdd } from 'playwright-bdd';
import { test } from '../../tests/fixtures'; // the suite's test, with its page objects

const { Given, When, Then } = createBdd(test);

When('the visitor filters by {string}', async ({ productsPage }, category: string) => {
  await productsPage.filterBy(category);
});
Then('only products in {word} are listed', async ({ productsPage }, category: string) => {
  await productsPage.expectOnlyCategory(category);
});
```

- Run `npx bddgen` before `npx playwright test`, locally and in CI. The generated tests go
  to a folder (`.features-gen` by default) that stays out of version control.
- Each step becomes a `test.step` titled with its keyword, so reports read like the
  feature file.
- Check the package's documentation for the installed version: its API has changed
  between major versions.

## Given / When / Then in detail

**Given — the world before the action.**

- Establishes state: data that exists, who the user is, system conditions.
- Written in past or present state: "Given a customer has an order awaiting dispatch".
- How it is achieved (API seeding, route mock, login via storage state) is hidden.
  "Given the orders service is unavailable" — not "Given route `/api/orders` returns 500".
- Omit Given when the starting state is the default; start with When.

**When — the single user action under test.**

- One meaningful action, possibly with an `And` for a tightly coupled second action.
- Use the user's verb: searches, filters, books, cancels, retries, signs in.
- Not: clicks, types, presses, scrolls, hovers (unless the gesture itself is the feature,
  e.g. accessibility keyboard navigation).

**Then — what the user can observe.**

- Visible outcomes: what is listed, shown, enabled, announced, or where the user ends up.
- Not internal state: database rows, local storage, network calls, component props.
- Be precise: "Then only that product is listed" (count + identity) beats "Then results
  are shown".

**And / But** continue the previous keyword. A second `When … Then …` pair is acceptable
for a short, coherent journey (error → retry → recovery), but more than two pairs
usually means the scenario should be split.

## Domain language

- Build a shared glossary with the product team and use it consistently
  ("product", "basket", "category" — not "item", "record", "dropdown option").
- Name UI concepts by purpose: "the search", "the category filter", "the product card" —
  not "the input", "the select", "the div".
- Describe errors by user impact: "a network error message is displayed", not
  "a `TypeError: Failed to fetch` is logged".
- Prefer realistic, meaningful example data in scenarios ("Footwear", "Trailblazer Hiking
  Boots") over `foo`, `test1`, `abc`.

## From a requirement to scenarios: example mapping

Before wording anything, work out the examples, ideally with the product owner and a
developer:

1. **Rules**: each business rule in the requirement, one per card.
2. **Examples**: for each rule, the concrete cases that show it, including the edge and
   failure cases ("no product matches", "the service is down").
3. **Questions**: anything nobody can answer yet. A question is not a scenario: it goes to
   the product owner.

Each example becomes one scenario. A rule with no example isn't understood yet; a rule with
too many examples is probably several rules.

## Scope and granularity

- **One rule per scenario.** Search-by-full-name and search-by-partial-name are two
  scenarios because they are two rules.
- **Independent scenarios.** Each sets up its own context; never rely on a previous
  scenario's state.
- **Short.** Aim for 3–6 steps. Long scenarios hide the behaviour under test; move
  setup into Given steps backed by fixtures or a `Background` / `beforeEach`.
- **Cover rules, not permutations.** Use a Scenario Outline or a data-driven loop of
  typed cases for input variations; keep one representative scenario per rule in
  the smoke tier.
- **Edge and failure states are behaviours too**: empty results, no data, server
  error, network failure, retry recovery. Each deserves a named scenario.

## Procedure: write the scenarios for a requirement

1. Map it: rules, examples, questions.
2. Send the questions to the product owner; don't guess the answers into scenarios.
3. For each example, write the title in the `should` form and 3–6 steps in Given / When /
   Then, in the glossary's words.
4. Check each step would survive a rebuild of the UI.
5. Run the review checklist below.

## Gotchas

- **Stale generated tests**: with `.feature` files, a run without `npx bddgen` executes the
  last generated tests, or none.
- **Ambiguous step definitions**: two patterns matching one step fail the generation.
  Make phrases specific to their domain.
- **Generic step libraries** (`I click {string}`, `I see {string}`) turn every scenario
  imperative. Delete them.
- **Outlines of technical data**: dozens of rows of ids and codes belong in a data-driven
  test, not in a scenario a product owner reads.
- **"I" and third-person roles mixed** in one suite. Pick the role form.
- **Step text drifting from its code**: rename the step when the assertion changes. In the
  agentic kit, `specCheck.stepAgreement: strict` fails when the spec's steps and the
  `test.step` titles disagree.

## Review checklist

- [ ] Title follows `<actor> should <outcome> [when <context>]` and contains no
      technical terms.
- [ ] Every top-level step starts with Given / When / Then / And / But.
- [ ] No selectors, URLs, status codes, HTTP verbs, JSON, or field names in any title.
- [ ] No UI mechanics verbs (click, type, press, hover) unless the gesture is the feature.
- [ ] Given steps describe state; how it is set up is hidden in code.
- [ ] Exactly one behaviour is tested; the title has no "and".
- [ ] Assertions appear only in Then steps; actions only in Given/When steps.
- [ ] Step text and code agree — the Then step asserts exactly what it claims.
- [ ] Concrete values in titles are business values a stakeholder recognises.
- [ ] A product owner could read the scenario aloud and agree it is the rule.

## Common rewrites

| Imperative / technical                                  | Declarative                                     |
| ------------------------------------------------------- | ----------------------------------------------- |
| Given I go to `/login` and enter user and password      | Given the customer is signed in                 |
| When I click `[data-testid=filter-category]` → Footwear | When the visitor filters by Footwear            |
| Then the API returns 200 and 1 item                     | Then only that product is listed                |
| Given the mock returns `{ data: [] }`                   | Given there are no products to show             |
| Then `.alert-error` is visible with text "500"          | Then a server error message is displayed        |
| When I click Retry button                               | When the visitor retries                        |
| Then the href equals `https://maker…/boots?id=42`       | Then the product card links to its maker's page |
