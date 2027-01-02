---
name: visual-testing
description: >-
  Visual regression and design QA in Playwright: screenshot tests with toHaveScreenshot,
  one reference platform for baselines, stable shots (masking, stylePath, frozen time and
  data), update modes and reviewing a baseline diff, a theme × breakpoint × state matrix,
  aria snapshots, rendered design tokens and contrast, and comparing with a design export.
  Use when adding or reviewing a screenshot test, a flaky or failing snapshot, dark mode or
  layout regressions, or design fidelity.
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

1. **One reference platform for baselines.** Fonts and anti-aliasing differ by operating
   system, so a baseline made on a laptop fails in CI. Make and compare baselines in the CI
   image, and run visual tests locally in the same image (`docker run`). Keep baselines per
   platform only when the suite really runs on several.
2. **Freeze what moves.** Animations are disabled and the caret hidden by default. Also fix
   the viewport, the time (`page.clock`), the data (seeded or mocked) and the fonts.
3. **Hide what is dynamic**: dates, counters, avatars, ads, maps. `mask: [locator]` for one
   test; `stylePath` for what the whole suite should hide.
4. **Shoot the smallest region that proves the point.** A component or section, not the
   full page, unless page layout is the behaviour.
5. **A baseline change is a review item.** An update is a decision someone checks in the
   diff viewer, committed with the change that caused it, never a way to make CI green.
6. **Tolerance is explicit and small, with a reason.** `maxDiffPixels` for a known noisy
   area; never raise `threshold` globally to hide drift.

## How `toHaveScreenshot` works

- It takes screenshots until two in a row match, then compares that image with the baseline.
  A page that never settles fails with "screenshot is not stable": find what moves.
- With no baseline, the first run writes one and **fails**. In CI that is a missing
  baseline, not a regression.
- Baselines are named from the test file, the test's title or the name you pass, and the
  project. Pass a name when the title may change.

```ts
test('header should keep its layout in dark mode on a phone', async ({ page, header }) => {
  await page.goto('/');
  await expect(header.root).toBeVisible();
  await expect(header.root).toHaveScreenshot('header-dark-phone.png', {
    mask: [header.basketCount], // the count depends on earlier tests' data
  });
});
```

Config (only the choices; the rest are defaults):

```ts
export default defineConfig({
  expect: {
    toHaveScreenshot: {
      maxDiffPixels: 10, // sub-pixel text rendering in the CI image
      stylePath: './tests/visual/screenshot.css', // hides carousels, scrollbars, live badges
    },
  },
  snapshotPathTemplate: '{testDir}/__screenshots__/{projectName}/{testFilePath}/{arg}{ext}',
  projects: [{ name: 'visual', use: { ...devices['Desktop Chrome'], colorScheme: 'light' }, grep: /@visual/ }],
});
```

With one reference platform, `{platform}` can stay out of the path; add it back when
baselines exist for several.

## Updating baselines

| Mode | Writes | Use |
| --- | --- | --- |
| `--update-snapshots=missing` | Only baselines that don't exist | A new visual test |
| `--update-snapshots=changed` | Only baselines that differ | An intended change, after review |
| `--update-snapshots=all` | Every baseline | Moving to a new reference platform, once |

Never run `all` to get past a failure.

## Procedure: add a visual test

1. Choose the state and the smallest region that shows it.
2. Fix its data, time and viewport; wait for the content the shot shows.
3. Mask or hide what is dynamic.
4. Run it in the CI image with `--update-snapshots=missing`, and open the new baseline: it
   must show the intended state, not a spinner or an empty list.
5. Run it again several times with retries off: it must pass unchanged.
6. Commit the baseline with the test.

## Procedure: review and update a baseline

1. Open the HTML report's image diff (expected, actual, diff and a slider).
2. Decide: an intended change (the code change says so), a regression (report it; the
   baseline stays), or instability (fix the cause: data, time, font, animation).
3. For an intended change, update in the CI image:
   `docker run --rm --ipc=host -v "$PWD":/work -w /work mcr.microsoft.com/playwright:v<version>-<distro> npx playwright test <file> --update-snapshots=changed`.
4. Commit the new baseline with the code change that caused it, so the reviewer sees both.

## The matrix

Pick the combinations a user meets; do not multiply every axis:

| Axis       | Typical values                                         |
| ---------- | ------------------------------------------------------ |
| Theme      | light, dark (`colorScheme`, or the app's theme switch) |
| Breakpoint | the design's breakpoints, for example 360, 768, 1280   |
| State      | default, hover, focus, error, loading, empty, disabled |
| Direction  | ltr, rtl, when the app supports it                     |

Generate one test per row from a typed table, with the combination in the title. Reach
hover with `hover()` and focus with the keyboard (Tab): `:focus-visible` styles don't appear
after a click.

## Aria snapshots

`toMatchAriaSnapshot` records the accessible structure (roles, names, levels) instead of
pixels. It is platform-independent and survives restyling, so prefer it when the point is
structure, not appearance. The `accessibility-testing` skill, if installed, covers it with
the other structure checks.

```ts
await expect(page.getByRole('navigation')).toMatchAriaSnapshot({ name: 'main-nav.aria.yml' });
```

## Design tokens and contrast

Check the rendered values on the element, not the source:

```ts
// `tokens` is the design system's export; `asComputedColor` is the suite's helper that
// converts a token to the format the browser reports (usually `rgb(r, g, b)`).
await expect(primaryButton).toHaveCSS('background-color', asComputedColor(tokens.color.primary));
```

- Read token values from the exported tokens, not retyped strings.
- Computed colours come back in the browser's serialisation: `rgb(...)` for most, but
  `oklch(...)` or `color(srgb ...)` for colours written in those spaces. Convert once, in the
  helper.
- Contrast: run axe's `color-contrast` rule (the `accessibility-testing` skill, if
  installed) rather than computing ratios by hand. Report the ratio and the WCAG level.

## Comparing against a design export

Optional, and a review aid rather than a gate:

- Export the design frame (for example from Figma) at exactly the test's viewport width and
  device pixel ratio: `toMatchSnapshot` fails when the image sizes differ.
- Compare region by region (`expect(await region.screenshot()).toMatchSnapshot('frame.png')`),
  with a tolerance high enough for font rendering, and attach both images and the diff.
- Expect differences from real data and fonts. Treat the result as input for a designer,
  not as pass or fail, unless the team has agreed a threshold.

A hosted visual-review service follows the same rules: a stable state, small regions, and a
person approving each change.

## Gotchas

- **A baseline made on a laptop** fails in CI. Make it in the CI image.
- **"Screenshot is not stable"**: something still moves: an animation `stylePath` doesn't
  cover, a late font, a live region, a video.
- **A missing baseline fails the first run.** Use `--update-snapshots=missing` for new tests,
  in the CI image.
- **A late web font** changes the shot between runs. Wait for `document.fonts.ready`, or
  serve the font from the test environment.
- **Renaming a test** leaves its old baseline behind. Pass screenshot names, and remove
  unused files from the snapshot folder.
- **A shot of the loading state by accident**: wait for the content before the assertion.
- **`mask` over a region the test is about** hides the regression. Mask only what is
  incidental.
- **Colour assertions against hex tokens** fail: the browser reports `rgb(...)`.

## Review checklist

- [ ] Baselines come from the reference platform (the CI image); the diff was reviewed.
- [ ] Time, data, viewport and fonts are fixed; only incidental regions are masked.
- [ ] The shot covers the smallest region that proves the point, after its content loaded.
- [ ] Tolerance is explicit and small, with a reason.
- [ ] New baselines were made with `missing`, changed ones with `changed`, never `all`.
- [ ] Structure checks use aria snapshots; token checks read exported tokens on rendered elements.
- [ ] Nothing is reported as passed without a run.
