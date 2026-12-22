---
name: accessibility-testing
description: Automated accessibility checks in Playwright, covering axe-core scans with WCAG tags, scanning each UI state, a reviewed baseline of known issues, keyboard and focus checks, accessible names, and what automation cannot prove. Use when adding or reviewing an accessibility test or a page's keyboard behaviour.
metadata:
  author: ianoflynnautomation
---

# Accessibility testing

Automated checks find a large share of WCAG failures cheaply, but not all of them. A green
scan means "no detectable violations in the states scanned", never "accessible".

## Guidance-only mode

Check that `@axe-core/playwright` is installed before scanning. When it is not, give
guidance only: open with "Guidance only: axe is not set up, so nothing was scanned", state
no violation counts, write "not verified", and end with `Skipped: <check> (<reason>)`.
Never report an accessibility check as passed without a run.

## Critical rules

1. **Scan against a stated standard.** Tag the WCAG level the team targets, for example
   `['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']`.
2. **Scan every state a user reaches**, not only the first paint: menus open, dialogs open,
   form errors shown, loading and empty states, both themes.
3. **Known issues are a reviewed baseline, not disabled rules.** Each entry names the rule,
   the target and the issue that tracks the fix. New violations fail; fixed ones are removed
   from the baseline.
4. **Fail on serious and critical** at least. Report moderate and minor too.
5. **Keyboard and focus are tested directly.** Axe cannot prove a flow works by keyboard.

## Axe scan

```ts
import AxeBuilder from '@axe-core/playwright';

test('checkout should have no detectable WCAG 2.2 AA violations with the error summary shown', async ({
  page,
  checkout,
}) => {
  await checkout.submitEmpty();
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .include(checkout.rootSelector)
    .analyze();
  expect(withoutKnownIssues(results.violations)).toEqual([]);
});
```

- Scope with `include` / `exclude` to the area under test; exclude third-party widgets
  the team does not own, with a reason.
- Attach the full results with `testInfo.attach` so a failure shows every node.
- One test per route or state, generated from a typed table, keeps failures specific.

## Known-issue baseline

```ts
const KNOWN = [{ rule: 'color-contrast', target: '.promo-banner', issue: '#412' }] as const;
```

Filter violations whose rule and target match an entry. Review the list in every release;
an entry without an open issue is removed.

## Keyboard and focus

```ts
await page.keyboard.press('Tab');
await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
await page.keyboard.press('Enter');
await expect(page.getByRole('main')).toBeFocused();
```

- Every interactive element is reachable by Tab in a sensible order, and operable by
  Enter or Space.
- Opening a dialog moves focus into it; Escape closes it and returns focus to the trigger.
- Focus is visible (check a focus style with `toHaveCSS`, or a screenshot of the focused
  state).
- Locating by role and name (`getByRole('button', { name })`) is itself a check that the
  accessible name exists. Prefer it everywhere.

## What automation cannot prove

Record these as manual checks for a release, not as passed:

- Meaningful alternative text and link text (axe sees that it exists, not that it helps).
- Logical reading and focus order across the whole page.
- Screen-reader announcements for dynamic changes.
- Reflow at 400% zoom, text spacing, reduced motion, forced colours.
- Captions and transcripts for media.
- Plain language and cognitive load.

## Review checklist

- [ ] Scans name the WCAG tags and cover each state the user reaches, in each theme.
- [ ] Known issues are listed with rule, target and tracking issue; no rule is disabled globally.
- [ ] Keyboard paths and focus management are tested for interactive features.
- [ ] Full results are attached on failure.
- [ ] Manual-only checks are listed, not claimed.
- [ ] Nothing is reported as passed without a run.
