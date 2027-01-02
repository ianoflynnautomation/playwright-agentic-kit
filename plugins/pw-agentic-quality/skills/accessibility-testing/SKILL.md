---
name: accessibility-testing
description: >-
  Accessibility (a11y) testing in Playwright: axe-core scans with WCAG 2.1 / 2.2 tags for
  each UI state, failing by impact, a node-level baseline of known issues, incomplete
  results, keyboard and focus checks, aria snapshots of accessible structure, reflow and
  forced colours, and what automation cannot prove. Use when adding or reviewing an
  accessibility test, a page's keyboard behaviour, or an axe or colour-contrast failure.
metadata:
  author: ianoflynnautomation
---

# Accessibility testing

Automated checks find a large share of WCAG failures cheaply, but not all of them. A green
scan means "no detectable violations in the states scanned", never "accessible".

## Guidance-only mode

Check that `@axe-core/playwright` is installed (the repository's dev dependencies) before
scanning. When it is not, give guidance only: open with "Guidance only: axe is not set up,
so nothing was scanned", state no violation counts, write "not verified", and end with
`Skipped: <check> (<reason>)`. Never report an accessibility check as passed without a run.

## Critical rules

1. **Scan against a stated standard.** WCAG 2.1 AA is what most regulations reference
   today; 2.2 AA adds a few criteria and is the safer target:
   `['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']`. Axe's `best-practice`
   rules are not WCAG: run them only if the team decided to.
2. **Scan every state a user reaches**, after it has settled: menus and dialogs open, form
   errors shown, loading, empty and error states, each theme.
3. **Fail on serious and critical violations.** Attach moderate and minor ones to the
   report. Report `incomplete` results as checks a person must make.
4. **Known issues are a reviewed baseline of nodes, not disabled rules.** Each entry names
   the rule, the element and the issue tracking the fix. New violations fail; a fixed entry
   is removed.
5. **Keyboard and focus are tested directly.** Axe can't prove a flow works by keyboard.

## The axe fixture

Put the shared tags and exclusions in one fixture, as Playwright's docs recommend:

```ts
import AxeBuilder from '@axe-core/playwright';
import { test as base } from '@playwright/test';

export const test = base.extend<{ makeAxeBuilder: () => AxeBuilder }>({
  makeAxeBuilder: async ({ page }, use) => {
    await use(() =>
      new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .exclude('#third-party-chat'), // not ours: tracked with the vendor, reason in AGENTS.md
    );
  },
});
```

## Failing by impact, with a baseline

```ts
import { expect, type TestInfo } from '@playwright/test';
import type { AxeResults, Result } from 'axe-core';

type Known = { rule: string; target: string; issue: string };
export const KNOWN: readonly Known[] = [
  { rule: 'color-contrast', target: '.promo-banner', issue: 'A11Y-412' }, // the tracker's id
];

const FAILING = new Set(['serious', 'critical']);

/** Violations left once known nodes are removed, with only the nodes that still fail. */
export function newViolations(results: AxeResults, known = KNOWN): Result[] {
  return results.violations
    .map(v => ({
      ...v,
      nodes: v.nodes.filter(
        n => !known.some(k => k.rule === v.id && n.target.join(' ').startsWith(k.target)),
      ),
    }))
    .filter(v => v.nodes.length > 0);
}

/** One readable line per violation, for the failure message. */
export const summarise = (violations: Result[]) =>
  violations.map(v => `${v.impact} ${v.id}: ${v.help} (${v.helpUrl}) at ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(', ')}`);

export async function expectAccessible(results: AxeResults, testInfo: TestInfo) {
  await testInfo.attach('axe-results.json', { body: JSON.stringify(results, null, 2), contentType: 'application/json' });
  const found = newViolations(results);
  if (results.incomplete.length) {
    testInfo.annotations.push({ type: 'a11y-needs-review', description: results.incomplete.map(r => r.id).join(', ') });
  }
  expect(summarise(found.filter(v => FAILING.has(v.impact ?? ''))), 'serious or critical accessibility violations').toEqual([]);
}
```

```ts
test('checkout error summary should have no serious WCAG 2.2 AA violations', async ({ page, checkout, makeAxeBuilder }, testInfo) => {
  await checkout.submitEmpty();
  await expect(checkout.errorSummary).toBeVisible(); // the state has settled
  await expectAccessible(await makeAxeBuilder().include(checkout.rootSelector).analyze(), testInfo);
});
```

- Match a known issue by rule **and** the start of the node's selector. A violation lists
  many nodes; a baseline entry hides only the ones it names.
- Review the baseline each release. An entry whose issue is closed, or whose node no longer
  fails, is removed.
- Scope with `include` and `exclude` to the area under test. Axe scans iframes and open
  shadow roots inside that area.
- Generate one test per page template and state from a typed table. Scan templates, not
  every URL built from them.

## Keyboard and focus

```ts
await page.keyboard.press('Tab');
await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
await page.keyboard.press('Enter');
await expect(page.getByRole('main')).toBeFocused(); // the skip target needs tabindex="-1"

// A dialog takes focus, keeps it, and gives it back.
await page.getByRole('button', { name: 'Edit address' }).click();
const dialog = page.getByRole('dialog', { name: 'Edit address' });
await expect(dialog.getByRole('textbox').first()).toBeFocused();
for (let i = 0; i < 10; i++) await page.keyboard.press('Tab');
await expect(dialog.locator(':focus')).toHaveCount(1); // focus never left the dialog
await page.keyboard.press('Escape');
await expect(page.getByRole('button', { name: 'Edit address' })).toBeFocused();
```

- Every interactive element is reachable by Tab (and Shift+Tab) in a sensible order, and
  operable by Enter or Space. Composite widgets (tabs, menus, listboxes, grids) use the
  arrow keys.
- Focus is visible. `:focus-visible` styles appear after a key press, not a click: press
  Tab to reach the element, then check the style or a screenshot of the focused state.
- Locating by role and name (`getByRole('button', { name })`) is itself a check that the
  accessible name exists. Prefer it everywhere.

## Accessible structure

An aria snapshot catches a regression in headings, landmarks, roles and names that axe
doesn't judge as a whole:

```ts
await expect(page.getByRole('main')).toMatchAriaSnapshot(`
  - heading "Checkout" [level=1]
  - region "Delivery address":
    - textbox "Postcode"
  - button "Place order"
`);
```

Keep snapshots to the structure that matters; a snapshot of every node fails on each copy
change.

## Partly automatable

| Check | How | What it still needs |
| --- | --- | --- |
| Reflow (WCAG 1.4.10) | A 320 CSS-pixel-wide viewport; assert no horizontal scroll and no clipped controls | A person at 400 % zoom on a real screen |
| Target size (WCAG 2.2, 2.5.8) | Axe's `target-size` rule, in `wcag22aa` | — |
| Forced colours, reduced motion | `forcedColors: 'active'`, `reducedMotion: 'reduce'`; assert controls stay visible and motion stops | Review with the operating system's high-contrast themes |
| Announcements | Assert the text of the `aria-live`, `role="status"` or `role="alert"` region after the change | What a screen reader actually says |
| Page language and title | Axe's `html-has-lang` and `document-title` | Whether the title describes the page |

## What automation cannot prove

Record these as manual checks for a release, not as passed:

- Meaningful alternative text and link text (axe sees that it exists, not that it helps).
- Logical reading and focus order across the whole page.
- Screen-reader output with at least one real screen reader and browser pair.
- Captions and transcripts for media.
- Plain language and cognitive load.

## Gotchas

- **Scanning mid-transition** gives flaky `color-contrast` results. Wait for the state, and
  set `reducedMotion: 'reduce'` for accessibility projects.
- **`incomplete` is not a pass.** Contrast over images or gradients lands there. List it
  for review.
- **A baseline matched by rule only** hides every future node of that rule. Match the node.
- **`disableRules` in the shared fixture** silences a rule for the whole suite. Disable a
  rule only in one scan, with the reason.
- **Upgrading axe-core adds rules.** Pin it, upgrade on its own, and triage new violations
  as a batch.
- **WebKit may skip links on Tab**, as Safari does by default. Run focus-order tests in
  Chromium.
- **Scanning in every functional test** adds a second or more per scan. Keep scans in
  dedicated accessibility tests.
- **A scan of the whole page** includes third-party widgets the team can't fix. Exclude them
  by name, with a reason, and track them with the vendor.

## Procedure: add accessibility coverage to a feature

1. List the feature's states a user reaches: default, open menus and dialogs, errors,
   loading, empty, each theme.
2. Add a row per state to the scan table, with the step that reaches it and the element that
   shows it has settled.
3. Add keyboard tests for each interactive flow: reach, operate, dialogs' focus in and out.
4. Add an aria snapshot of the structure that matters (headings, landmarks, main controls).
5. Run the scans. Fix or triage each serious and critical violation (below).
6. List the manual checks the feature needs for its release.

## Procedure: triage a new violation

1. Read the attached `axe-results.json`: rule, impact, help URL and the failing nodes.
2. Reproduce it in the browser: the same state, the same theme.
3. Decide:
   - **A real defect in our code**: report it; the test stays red.
   - **Third-party content**: exclude it by name with a reason, and raise it with the vendor.
   - **Known and tracked**: add a baseline entry for those nodes, with the issue id.
4. Never lower the impact threshold, or disable the rule, to make the test pass.

## Review checklist

- [ ] Scans name the WCAG tags and cover each state the user reaches, after it settles, in each theme.
- [ ] Serious and critical violations fail; moderate, minor and `incomplete` are attached.
- [ ] The baseline matches rule and node, names a tracking issue, and is reviewed.
- [ ] No rule is disabled suite-wide.
- [ ] Keyboard paths and dialog focus are tested for interactive features.
- [ ] Full results are attached on failure.
- [ ] Manual-only checks are listed, not claimed.
- [ ] Nothing is reported as passed without a run.
