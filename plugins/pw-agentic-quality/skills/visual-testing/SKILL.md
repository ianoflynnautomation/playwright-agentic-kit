---
name: visual-testing
description: Visual and design QA in Playwright, covering screenshot baselines per platform, masking and freezing for stable images, a theme × breakpoint × state matrix, aria snapshots, computed-style checks for design tokens and contrast, and an optional design-export comparison. Use when adding or reviewing a screenshot, aria snapshot or design-fidelity test.
metadata:
  author: ianoflynnautomation
---

# Visual testing and design QA

Visual tests catch what behaviour tests cannot: a broken layout, a lost style, a theme that
no longer applies. They are also the easiest tests to make flaky or meaningless. Each one
must be stable, reviewed when its baseline changes, and about something a user would see.

## Guidance-only mode

Before measuring anything, check the tooling is there: `@playwright/test` with
`toHaveScreenshot`, the committed baselines, and (for token checks) the token source. When
something is missing, give guidance only:

- Open the reply with: "Guidance only: <tool> is not set up, so nothing was measured."
- State no ratios, pixel counts or pass results. Write "not verified" instead.
- End with `Skipped: <check> (<what is missing>)` for each check not run.

Never report a visual or design check as passed without a run that produced it.

## Critical rules

1. **Baselines are per platform.** Fonts and anti-aliasing differ by OS. Keep the platform
   in `snapshotPathTemplate` (`{platform}`), and regenerate on every platform the suite
   runs on, usually through the CI image.
2. **Freeze what moves.** `animations: 'disabled'`, `caret: 'hide'`, a fixed viewport, fixed
   time (`page.clock`), fixed data (seeded or mocked), web fonts loaded before the shot.
3. **Mask what is dynamic**: dates, counters, avatars, ads, maps (`mask: [locator]`).
4. **Shoot the smallest region that proves the point.** A component or section, not the
   full page, unless page layout is the behaviour.
5. **A baseline change is a review item.** Updating with `--update-snapshots` is a decision
   someone checks in the diff viewer, never a way to make CI green.
6. **Tolerance is explicit and small.** Prefer `maxDiffPixels` for a known noisy area;
   never raise `threshold` globally to hide drift.

## Screenshot tests

```ts
test('header should keep its layout in dark mode on a phone', async ({ page, header }) => {
  await gotoShell(page, '/');
  await expect(header.root).toHaveScreenshot('header-dark-phone.png', {
    animations: 'disabled',
    caret: 'hide',
    mask: [header.basketCount],
    maxDiffPixels: 50,
  });
});
```

Config:

```ts
expect: { toHaveScreenshot: { animations: 'disabled', scale: 'css' } },
snapshotPathTemplate: '{testDir}/__screenshots__/{platform}/{projectName}/{testFilePath}/{arg}{ext}',
```

## The matrix

Pick the combinations a user meets; do not multiply every axis:

| Axis       | Typical values                                         |
| ---------- | ------------------------------------------------------ |
| Theme      | light, dark (`colorScheme`, or the app's theme switch) |
| Breakpoint | the design's breakpoints, for example 360, 768, 1280   |
| State      | default, hover, focus, error, loading, empty, disabled |
| Direction  | ltr, rtl, when the app supports it                     |

Generate one test per row from a typed table, with the combination in the title.

## Aria snapshots

`toMatchAriaSnapshot` records the accessible structure (roles, names, levels) instead of
pixels. It is platform-independent and survives restyling, so prefer it when the point is
structure, not appearance.

```ts
await expect(page.getByRole('navigation')).toMatchAriaSnapshot({ name: 'main-nav.aria.yml' });
```

## Design tokens and contrast

Check the rendered values, not the source:

```ts
await expect(primaryButton).toHaveCSS('background-color', tokenToRgb(tokens.color.primary));
const value = await page.evaluate(() =>
  getComputedStyle(document.documentElement).getPropertyValue('--color-primary').trim(),
);
expect(value).toBe(tokens.color.primary);
```

- Read token values from the design system's exported tokens, not retyped strings.
- Contrast: measure computed foreground and background (composited over the real
  background) or run axe's `color-contrast` rule (see the `accessibility-testing` skill).
  Report the ratio and the WCAG level it meets.

## Comparing against a design export

Optional, and a review aid rather than a gate:

- Export the design frame (for example from Figma) at the same viewport and scale.
- Compare region by region with `toMatchSnapshot`, with a tolerance high enough for font
  rendering, and attach both images and the diff to the report.
- Expect differences from real data and fonts. Treat the result as input for a designer,
  not as pass or fail, unless the team has agreed a threshold.

## Review checklist

- [ ] Baselines exist for every platform the suite runs on; the diff was reviewed.
- [ ] Animations, caret, time, data and fonts are fixed; dynamic regions are masked.
- [ ] The shot covers the smallest region that proves the point.
- [ ] Tolerance is explicit and small, with a reason.
- [ ] Structure checks use aria snapshots; token checks read exported tokens.
- [ ] Nothing is reported as passed without a run.
