---
name: devtools
description: >-
  Diagnose a slow, janky or timing-out page with the Playwright CLI and CDP: boot path,
  Web Vitals (LCP, CLS, INP), throttling, JS weight, memory and listener leaks. Use when
  a test times out on a cold or throttled environment, or a page feels slow. Chromium only.
metadata:
  author: ianoflynnautomation
---

# Diagnose a slow page

Everything here runs inside an `npx playwright cli` session: one attached to a paused
test (`--debug=cli`), or a plain `open`. Start the session the way your agent or the
`playwright-cli` skill describes, then run the scripts below with `run-code --filename`.
Each script is a bare function expression and needs Chromium, because it uses CDP.

## Where the scripts are

The scripts are in this skill's `scripts/` folder: `${CLAUDE_SKILL_DIR}/scripts/`.

If that path starts with a dollar sign and braces instead of a real folder, the tool
didn't fill it in:

- Claude Code: load this skill with the Skill tool; the loaded copy has the real path.
- Other tools (Copilot, Codex, Grok): `node_modules/playwright-agentic-kit/plugins/pw-agentic-core/skills/devtools/scripts/`.

Check the path with `ls` before running a script.

## Detection and overrides

The scripts find the page's parts generically: the shell by landmarks (`header`, `nav`,
`[role=navigation]`), content by the first meaningful element in `main`, API calls by
`/api` or `/graphql` in the URL. Every result has a `detected` field with the selectors used
and the element that matched. **Read it first**: a wrong match measures the wrong thing.

To override for the session, store JSON under the `pw-devtools` sessionStorage key. It
survives the scripts' reloads:

```sh
npx playwright cli -s=<session> run-code "async page => page.evaluate(() => sessionStorage.setItem('pw-devtools', JSON.stringify({ content: '[data-testid=order-row]', api: '/v2/' })))"
```

| Key | Used by | Meaning |
| --- | --- | --- |
| `shell` | boot profile | CSS for the application shell (header or nav) |
| `content` | all three | CSS for "the page's content is visible" (a row, a card, an empty state) |
| `flags` | boot profile | Regex for the feature-flag request, if the app has one |
| `api` | boot profile | Regex for the data requests to show in the boot chain |
| `navLinks` | leak check | CSS for the links to click through |
| `skip` | leak check | Regex (href or text) for links never to click |

## 1. Boot-path profile

```sh
npx playwright cli -s=<session> --raw run-code --filename=${CLAUDE_SKILL_DIR}/scripts/boot-profile.js
```

This reloads the current route twice with the cache disabled: once on desktop, and once on
a slow-4G phone (150 ms RTT, 1.6 Mbps, 4x CPU). For each profile it returns:

- `shellMs` / `contentMs`: reload until the shell is attached / until content is visible.
- `bootChain`: start and end (ms from navigation) of the document, the feature-flag
  request if found, the route chunks (JS requested after an ES-module entry ran), and the
  API calls. Gaps between links are serial waiting the visitor sees. With a classic
  (non-module) bundle, `routeChunks` is `null` and a note says so.
- `lcpMs`, `cls`, `tbtMs`, `longTasks`, JS file count and transfer size (largest three),
  and CDP runtime metrics (heap, DOM nodes, layouts, style recalcs, script time).
- `overBudget`: anything over `BUDGETS` in the script. These are lab budgets: desktop uses
  the Web Vitals "good" thresholds, and slow 4G is a looser starting point. Replace them
  with the application's own baselines.

**Reading it.** A well-behaved single-page app loads its flags and route chunk in
parallel, then starts its data fetch straight away. Look for:

- **A gap between the last flag or chunk and the first API call**: the page waits before
  it fetches. For example, in React a gap of about 300 ms often means a Suspense fallback
  committed and its throttle is holding the page, typically because the route chunk
  missed a preload.
- **`contentMs` well after the last API call ends**: rendering or an entrance animation
  delays content.
- **`cls` over 0.1**: something shifts as data lands. A common cause is a footer or
  sidebar visible during a short loading state, pushed away when content arrives.

**As a regression gate.** If the suite has an opt-in performance project that asserts
budgets per route, this script explains a miss; that test catches one.

**As a timeout explanation.** If `slow4g.shellMs` or `contentMs` approaches the timeout
the suite waits for the app to start, a cold CI environment will time out there. That is
an environment or app finding. Raising the timeout hides it.

## 2. Leak check

```sh
npx playwright cli -s=<session> --raw run-code --filename=${CLAUDE_SKILL_DIR}/scripts/leak-check.js
```

This clicks through up to 10 same-origin navigation links for 5 rounds with no reloads,
forces garbage collection, and samples JS heap, DOM nodes, event listeners and documents
after each round. It skips links that sign out, delete or leave the origin. Round 1 is
warm-up. `suspects` lists metrics that rose every round by more than 10% after it.

A heap that rises a few percent and then flattens, while listeners, nodes and documents
stay flat, is not a leak. A suspect means the app keeps something alive per navigation
(listeners, intervals, subscriptions). That is an app finding, reproduced by the script.

## 3. JS coverage

```sh
npx playwright cli -s=<session> --raw run-code --filename=${CLAUDE_SKILL_DIR}/scripts/js-coverage.js
```

This reloads once and returns, per file, its size, the share executed on load, and the
unused kB, sorted by unused bytes. A large, mostly unused file points to code splitting in
the app. A chunk that should load only on demand appearing here (a library needed only for
one rare action, say) is a regression.

## 4. One-off recipes (`run-code`)

```js
// Offline mid-session (error and retry states without mocks)
async page => {
  await page.context().setOffline(true);
}

// Throttle, then explore by hand (undo with rate 1, latency 0, throughput -1)
async page => {
  const c = await page.context().newCDPSession(page);
  await c.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 400,
    downloadThroughput: 50000,
    uploadThroughput: 20000,
  });
  await c.send('Emulation.setCPUThrottlingRate', { rate: 6 });
}

// Interaction latency (INP), step 1: start recording
async page => {
  await page.evaluate(() => {
    window.__pwInteractions = [];
    new PerformanceObserver(list => {
      for (const e of list.getEntries()) {
        if (e.interactionId) window.__pwInteractions.push({ name: e.name, ms: Math.round(e.duration), target: e.target?.tagName });
      }
    }).observe({ type: 'event', durationThreshold: 16, buffered: true });
  });
}

// Step 2: interact with `click`, `type` and `press`, then read the slowest interactions.
// The worst one approximates INP; over 200 ms is slow.
async page => page.evaluate(() => {
  const all = window.__pwInteractions ?? [];
  return { count: all.length, slowest: [...all].sort((a, b) => b.ms - a.ms).slice(0, 5) };
})
```

Built-in CLI commands cover the rest: `console error`, `requests` (`--static` for assets),
`request <n>` / `response-body <n>`, `tracing-start` / `tracing-stop`, and `resize`.

## Gotchas

- **The boot profile and coverage reload the page.** In a session attached to a paused
  test, that throws away the test's state. When the state matters, profile the route in
  its own `open` session.
- **The first run after a stack restart is cold** on the server side. Run once more
  before trusting a number.
- **Local and Docker numbers are lower bounds.** A hosted environment adds network, TLS
  and any edge proxy.
- **These are lab numbers.** CDP throttling approximates a phone; it is not field data
  from real users.
- **Chromium only.** The scripts fail in Firefox and WebKit sessions.
- **The INP recording lives in the page.** A reload or full navigation clears it.

## Reporting

Report numbers with their conditions: route, profile, environment, cold or warm, and the
`detected` selectors. Attribute each finding to the link in the chain that owns it. A
performance regression is an app finding with evidence (the boot chain before and after),
not a test change. Never raise a test timeout to absorb it.

Keep the application's measured baselines (per route, per profile, with the date and
environment) in the repository's docs, so a new number has something to compare against.

The scripts need no extra server. A repository that already runs a Chrome DevTools MCP
server can use its performance tools for the same measurements.
