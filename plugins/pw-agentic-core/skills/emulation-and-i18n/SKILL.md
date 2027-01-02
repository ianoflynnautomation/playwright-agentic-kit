---
name: emulation-and-i18n
description: >-
  Devices, browsers and locales in Playwright: device and browser projects, viewport,
  touch and mobile emulation, colour scheme, reduced motion, offline, print; locale,
  timezone, right-to-left layouts, number, date and currency formats, pseudo-localisation
  and missing translations. Use when a test must run on mobile, another browser or in
  another language, or fails only there.
---

# Emulation and internationalisation

Emulation changes what the browser reports and how it lays out the page. It is not a real
device: WebKit on Linux is not Safari on an iPhone, and there is no real touch hardware or
mobile CPU. Use emulation for layout, behaviour and formats; use real devices (a device
cloud, or the team's own) when a defect only reproduces there. Prefer the repository's own
projects and fixtures; this skill is the general shape.

## Critical rules

1. **Run most of the suite once, on one browser and one locale.** Cross-browser, device and
   locale runs use a small critical-path set, chosen by tag or project, not the full suite
   times every combination.
2. **Set emulation in config or `test.use`, before the page loads.** A page reads its
   locale, viewport and colour scheme when it starts.
3. **Formatted values are literal oracles.** Expect `"1.234,50 €"`, never a value computed
   with `Intl` in the test: that repeats the product's logic and agrees with its bugs.
4. **Pin locale and timezone in every project**, so a laptop and CI agree.

## Projects

```ts
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  use: { locale: 'en-GB', timezoneId: 'UTC' },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] }, grep: /@cross-browser/ },
    { name: 'webkit', use: { ...devices['Desktop Safari'] }, grep: /@cross-browser/ },
    { name: 'mobile-chrome', use: { ...devices['Pixel 7'] }, grep: /@mobile/ },
    { name: 'mobile-safari', use: { ...devices['iPhone 15'] }, grep: /@mobile/ },
    { name: 'de-DE', use: { ...devices['Desktop Chrome'], locale: 'de-DE', timezoneId: 'Europe/Berlin' }, grep: /@i18n/ },
  ],
});
```

- `devices[...]` sets the viewport, user agent, scale factor, `isMobile`, `hasTouch` and
  the default browser together. Override one field after the spread.
- Branded browsers: `channel: 'chrome'` or `'msedge'`, when the product supports them
  specifically.
- The device list ships with Playwright: `devices` in `@playwright/test`. A name that isn't
  in it is undefined, and the spread silently adds nothing.

## Mobile and touch

- `tap()` needs `hasTouch: true`; `click()` still works and is usually what the test means.
- `isMobile` (meta viewport, touch-first behaviour) isn't supported in Firefox.
- There is no swipe or pinch API. Dispatch the touch or pointer events the page listens for
  (`locator.dispatchEvent('touchstart', …)`, or `page.mouse` for pointer events), or test
  the same behaviour through its button or keyboard alternative.
- Responsive breakpoints in one test: `page.setViewportSize({ width: 375, height: 812 })`,
  then assert the layout change (the menu becomes a button). Across many breakpoints, use a
  project per size, or the visual-testing skill's matrix, if the repository has it.

## Other emulation

| Need | Setting |
| --- | --- |
| Dark mode | `colorScheme: 'dark'`, or `page.emulateMedia({ colorScheme: 'dark' })` mid-test |
| Reduced motion | `reducedMotion: 'reduce'`: also makes animations settle for screenshots |
| High contrast | `forcedColors: 'active'` |
| Print styles | `page.emulateMedia({ media: 'print' })`, then assert or `page.pdf()` in Chromium |
| Offline | `context.setOffline(true)`, then assert the offline message and the retry |
| No JavaScript | `javaScriptEnabled: false`, for progressive enhancement |
| Location | `geolocation` and `permissions` (see browser-interactions, if installed) |

## Locale and language

`locale` sets `navigator.language`, `Intl` defaults and the `Accept-Language` header. Many
apps choose the language another way (a URL segment, a cookie, the account's setting): set
that too, or the page stays in the default language.

```ts
test.use({ locale: 'de-DE', timezoneId: 'Europe/Berlin' });

test('shopper should see prices in the local format @i18n', async ({ page }) => {
  await page.goto('/de/orders/ORD-1001');
  await expect(page.getByTestId('order-total')).toHaveText('1.234,50 €');
  await expect(page.getByTestId('order-date')).toHaveText('2. Januar 2027');
});
```

- Formats contain non-breaking and narrow no-break spaces (`\u00a0`, `\u202f`), for
  example between a number and its currency. Write them in the expected string, or match
  with a regular expression using `\s`, and check how the assertion compares whitespace.
- Locators by role and name change with the language. Tests in another locale locate by
  test id or by a stable role, and assert the translated text.
- Don't check every translated string in UI tests. Missing or stale translations are found
  faster by checking the translation files, at a lower tier.

## Right-to-left

```ts
test.use({ locale: 'ar-EG' });
await page.goto('/ar/');
await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
```

- Assert the direction, then the layout: the navigation and icons are mirrored, text aligns
  to the right, numbers and product codes keep their own direction. A screenshot per
  right-to-left page catches most layout defects.
- Mixed-direction text (an English product name in Arabic) is where defects hide: include
  one.

## Pseudo-localisation and missing translations

- A pseudo-locale (accented, about 40 % longer text, for example `[Ŝĥöþþîñĝ ƀåšķéţ ·····]`)
  finds truncation, overlap and hard-coded strings in one run, without a translator. Any
  plain English left on the page is hard-coded.
- A missing translation often shows its key (`checkout.summary.title`). Scan each page's
  text for the key pattern the app uses, and fail on a match.

## Time zones

- Dates near midnight and daylight-saving changes render differently per zone. Combine
  `timezoneId` with `page.clock.install({ time })` (see browser-interactions, if installed)
  for a date that crosses the boundary.
- A server that formats dates in its own zone and a browser that formats in the user's are
  two different oracles: know which one the scenario checks.

## Gotchas

- **`test.use({ ...devices['iPhone 15'] })` inside a `describe`** fails, because it sets the
  default browser type, which needs a new worker. Put it at the top of the file, or make a
  project.
- **A device name with a typo** spreads `undefined`: nothing is emulated and nothing fails.
- **Locale set, page still in English:** the app chooses its language by URL, cookie or
  account, not `Accept-Language`.
- **A space that isn't a space** in formatted numbers and currencies.
- **A passing emulated run isn't proof for the real device.** Say "emulated" in reports.
- **Every test times every project** multiplies the run time. Filter with `grep` per
  project.

## Procedure: add a device, browser or locale to the suite

1. Decide which tests it must run: tag them (`@mobile`, `@cross-browser`, `@i18n`) or name
   the files.
2. Add a project with the device or locale, its timezone, and a `grep` for the tag.
3. Set the app's own language switch (URL, cookie or account) in a fixture, if it has one.
4. Write the expected values as literals for that locale.
5. Run the project alone, then repeat each new test with retries off.
6. Add it to CI at the tier the critical-path set runs.

## Review checklist

- [ ] Locale and timezone are pinned in every project.
- [ ] Extra browsers, devices and locales run a tagged subset, not the whole suite.
- [ ] Expected formats are literals, not computed with `Intl`.
- [ ] The app's own language setting is set, not only `locale`.
- [ ] Right-to-left pages assert `dir` and their layout.
- [ ] Emulated results are reported as emulated.
