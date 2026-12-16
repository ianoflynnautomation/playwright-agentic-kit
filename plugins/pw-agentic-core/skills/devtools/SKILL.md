---
name: devtools
description: Chrome DevTools-level diagnosis of the application under test through the pinned Playwright CLI and CDP. Covers boot-path performance (document → feature flags → route chunk → list API), Web Vitals (LCP, CLS, TBT), network and CPU throttling, JS weight, runtime metrics, memory and listener leaks across client-side navigation, and request, console and coverage inspection. Use when a test is slow or times out on a cold or throttled environment, a charter is about performance or mobile networks, someone asks why a page is slow or janky, or a heal hinges on what the page did over time. Chromium only. Do not use for locators (selectors skill) or backend spans (a tracing integration, if the repository enables one).
metadata:
  author: ianoflynnautomation
---

# DevTools for this suite

Everything here runs inside an `npx playwright cli` session, so it works in the
healer's `--debug=cli` session, the explorer's `explore.spec.ts` session, or a plain
`open`. Start a session the way the agent files describe, then use the scripts below with
`run-code --filename`. Each script is a bare function expression and needs Chromium,
because it uses CDP via `page.context().newCDPSession(page)`.

## 1. Boot-path profile

```sh
npx playwright cli -s=<session> --raw run-code --filename=<skills dir>/devtools/scripts/boot-profile.js
```

This reloads the current route twice with the cache disabled: once on desktop, and once
on a slow-4G phone (150 ms RTT, 1.6 Mbps, 4x CPU). For each profile it returns:

- `shellMs` / `contentMs`: reload until the header nav is attached / until the first
  card, empty state or heading is visible. This is what the suite's navigation helper waits for, measured.
- `bootChain`: start/end (ms from navigation) of the document, the feature-flag request (if the app has one), the
  route chunks (JS requested dynamically once the entry module runs) and the list API
  call. Gaps between links are serial waiting the visitor sees.
- `lcpMs`, `cls`, `tbtMs`, `longTasks`, JS file count and transfer size (largest three),
  and CDP runtime metrics (heap, DOM nodes, layouts, style recalcs, script time).
- `overBudget`: anything over `BUDGETS` in the script. These are Web Vitals "good"
  thresholds plus a shell budget for this app.

Vitals are read once LCP and CLS have been quiet for 2 s, so each profile takes a few
seconds longer than `contentMs`.

**Reading it.** A well-behaved single-page app loads its flags and route chunk in
parallel, then starts the list fetch straight away. Look for:

- A gap between `max(featureFlag.end, last route chunk)` and `listApi.start`: the page
  waits before it fetches. In React, a gap of about 300 ms usually means a Suspense
  fallback committed and React's fallback throttle is holding the page back, often
  because the route chunk missed a preload.
- `contentMs` well after `listApi.end`: rendering or an entrance animation delays content.
- `cls` over 0.1: something shifting as data lands. A footer is the usual suspect: a
  loading state shorter than the viewport leaves it on screen until content pushes it out.

Keep your app's measured baselines (per route, per profile, with the date and
environment) in your conventions or environments skill, so a new number has something
to be compared with.

Re-run once before you trust a number. The first run after a stack restart is cold
server-side. Local and Docker numbers are lower bounds, because a hosted environment adds network, TLS
and any edge proxy.

**As a regression gate.** If the suite has an opt-in performance project that asserts
shell, content, LCP and CLS budgets per route, use this script to explain a miss and the
test to catch one.

**Turning it into a test timeout story.** If `slow4g.shellMs` approaches
the suite's app-boot timeout, a cold CI environment will time out in the navigation helper. That is an
environment or app finding. Raising the timeout hides it.

## 2. Leak check

```sh
npx playwright cli -s=<session> --raw run-code --filename=<skills dir>/devtools/scripts/leak-check.js
```

This clicks through every header nav link for 5 rounds with no reloads, forces GC, and
samples JS heap, DOM nodes, event listeners and documents after each round. Round 1 is
warm-up. `suspects` lists metrics that rose every round by more than 10% after it.
A heap that rises a few percent and then flattens, while listeners, nodes and documents
stay flat, is not a leak. A suspect means the app keeps
something alive per navigation (listeners, intervals, subscriptions). That is an app
finding, reproduced by the script.

## 3. JS coverage

```sh
npx playwright cli -s=<session> --raw run-code --filename=<skills dir>/devtools/scripts/js-coverage.js
```

This reloads once and returns, per file, its size, the share executed on load, and the
unused kB, sorted by unused bytes. Large and mostly unused points to code splitting in
the app. A chunk that should load only on demand (an auth library needed only for a
write, say) appearing here is a regression.

## 4. One-off recipes (`run-code`)

```js
// Offline mid-session (error and retry states without mocks)
async page => {
  await page.context().setOffline(true);
};

// Throttle only, then explore by hand (undo with rate 1 / latency 0 / throughput -1)
async page => {
  const c = await page.context().newCDPSession(page);
  await c.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 400,
    downloadThroughput: 50000,
    uploadThroughput: 20000,
  });
  await c.send('Emulation.setCPUThrottlingRate', { rate: 6 });
};
```

Built-in CLI commands cover the rest: `console error`, `requests` (`--static` for
assets), `request <n>` / `response-body <n>`, `tracing-start` / `tracing-stop`, and
`resize`.

## 5. Reporting

Report numbers with their conditions: route, profile, environment, cold or warm.
Attribute each finding to the link in the chain that owns it. A perf regression is an
app finding with evidence (`bootChain` before and after), not a test change. Never raise
a test timeout to absorb it.

Chrome DevTools MCP (`chrome-devtools-mcp`) offers the same CDP data as tools, with
performance-insight summaries. It is not configured in `.mcp.json`; the scripts above
give the agents the same measurements with no extra server.
