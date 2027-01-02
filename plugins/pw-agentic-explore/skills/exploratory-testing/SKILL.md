---
name: exploratory-testing
description: >-
  Charter-based, session-based exploratory testing (SBTM) in a live browser: charters from
  risk and recent change, time-boxed sessions, heuristics (SFDPOT, HICCUPPS), tours,
  automatic oracles, confirming findings, and the report. Use to explore, bug-hunt, run a
  bug bash or find what scripted tests miss; not for planning scenarios or writing tests.
metadata:
  author: ianoflynnautomation
---

# Exploratory testing

Values written as `{placeholders}` come from `agentic.config.json` (the table is in the `agentic-testing` skill).

Scripted tests confirm what the spec already says. Exploration looks for what nobody
wrote down. A session is **time-boxed, chartered and reported**. It is not open-ended
clicking, and its output is evidence, not test code.

## 1. Charter

One sentence: **Explore** _target_ **with** _resources / techniques_ **to discover**
_information_. Examples:

- Explore the basket and checkout with rapid changes, reloads and back/forward to discover state-sync bugs.
- Explore every list page at 360px with long seeded names to discover layout and truncation defects.
- Explore a list page with a failing and a slow API (mocked) to discover error-handling and retry gaps.
- Explore order history as a second customer, changing ids in the URL, to discover data another user can see.
- Explore the checkout with the keyboard only to discover focus traps and unreachable controls.
- Explore deep links with malformed query parameters to discover crashes and silent wrong results.

A charter names one target and one risk. "Test the app" is not a charter. If you were
given none, choose in this order and state the charter at the top of the report:

1. **What changed recently**: the git log, release notes or changed routes since the last
   release or the last session on that area. New code is where new defects are.
2. **Where defects cluster**: open and recent issues, and earlier reports in
   `{explorationReports}/`.
3. **The highest-ranked unexplored row in §5.**

## 2. Session shape (SBTM)

- **Budget**: default 60 browser actions or 30 minutes, whichever comes first. Stop
  when you hit it. A long session finds less per minute than two short ones.
- **Split of effort**: aim for most of the session in test design and execution. Time
  spent investigating a bug or fighting setup is recorded separately in the report.
- **Session sheet**: keep running notes as you go: what you tried, what you saw, and
  what you would try next. The report is built from these notes, not from memory.
- **Opportunity**: when you notice something off-charter, write it under "Follow-up
  charters" and carry on with the charter. Don't chase it.
- **Data you may change**: explore with records you created for the session (through
  the UI, with a unique prefix such as `explore-<date>-`), never by editing or deleting seeded or shared
  records. Other tests and sessions depend on them. Before a tour that submits, edits or
  deletes, create what it needs, and list everything you created in the report.
- **Evidence**: record a trace for any session that may need replaying (the CLI's tracing
  commands, `playwright-cli` skill, `references/tracing.md`). Mock a failing or slow API
  with the CLI's `route` command (`references/request-mocking.md`).

## 3. Heuristics: what to vary

**SFDPOT** (one row = one direction to push):

| Letter     | Ask                     | Examples                                                               |
| ---------- | ----------------------- | ---------------------------------------------------------------------- |
| Structure  | What is it made of?     | Components, forms, lists, navigation, dialogs, lazy-loaded parts       |
| Function   | What does it do?        | Search, filter, sort, save, undo, retry, export, settings              |
| Data       | What does it process?   | Long values, accents, apostrophes, emoji, empty fields, huge lists     |
| Platform   | What does it depend on? | The API, third parties, feature flags, browser, viewport, colour scheme |
| Operations | How is it used?         | Deep links, refresh, back/forward, new tab, slow network, two users    |
| Time       | What changes over time? | Dates near midnight, DST changes, timezones, expiry, sessions timing out |

Your app's own examples are in `{conventionsSkill}` (`references/exploration-risks.md`), when it has one.

**Interrupts and state**: refresh mid-load; back/forward after each change; open the
current URL in a new tab and compare it with the original; change an input while the
previous request is still in flight; submit twice quickly; resize across the mobile
breakpoint mid-interaction; change a setting, then reload.

**Input**: empty, one character, a partial seeded value, the full value in another case,
leading and trailing spaces, `%`, `'`, `<b>`, 200 characters, accented and unaccented
(`Zoë` and `Zoe`), right-to-left text, numbers at their limits.

**Roles and sessions**: the same page as each role, and signed out; a session that expires
mid-task; an id in the URL changed to another user's record; two tabs or two users editing
the same record.

**Tours** (pick one per session):

- _Landmark_: every route via the navigation only.
- _Back-alley_: the least-used controls: footer, help, settings, external links.
- _Saboteur_: break the network with mocks: errors, timeouts, slow responses.
- _Couch-potato_: do nothing; let a page sit, and reload with a cold cache.
- _Keyboard_: only Tab, Shift+Tab, Enter, Space, Escape and the arrows. Focus must be
  visible, in a sensible order, and never trapped. Read the accessible names in the CLI's
  snapshot: a button without a name is a finding axe may miss.
- _Persona_: one role's real task end to end, as that user would do it.

For a feature backed by an AI model, take its states and safety cases from the
`testing-ai-features` skill, if installed.

## 4. Oracles: how you know something is wrong

**Automatic, after every state worth judging.** Run both:

```sh
npx playwright cli -s=<session> --raw run-code --filename=${CLAUDE_SKILL_DIR}/scripts/oracles.js
npx playwright cli -s=<session> console error
```

If the script path starts with a dollar sign and braces instead of a real folder, the
tool didn't fill it in. In Claude Code, load this skill with the Skill tool to get the
real path. In other tools it is
`node_modules/playwright-agentic-kit/plugins/pw-agentic-explore/skills/exploratory-testing/scripts/oracles.js`.
Check it with `ls` before running.

The probe returns arrays: axe WCAG 2.1 A/AA violations, horizontal overflow, leaked
`undefined`/`NaN`/`Invalid Date`/`[object Object]`, broken images, dead links, duplicate
ids, failed/slow/repeated API calls, and, when configured, a list invariant (the stated
total, the items and the empty state agree). `[]` means that oracle passed. **Read
`unchecked` first**: an oracle listed there didn't run (no axe-core, a browser without
response status, an unconfigured list check), and its empty array is not a pass. `detected`
shows which requests counted as API calls. Probe results are suspicions: confirm each one (§6).

By default, API calls are fetch and XHR requests to the page's own origin. To judge another
API host, or to turn on the list check, store overrides for the session:

```sh
npx playwright cli -s=<session> run-code "async page => page.evaluate(() => sessionStorage.setItem('pw-oracles', JSON.stringify({ api: '^https://api\\\\.shop\\\\.test/', total: '[data-testid=results-total]', item: '[data-testid=result]', empty: '[data-testid=no-results]' })))"
```

**Judgement (HICCUPPS).** A behaviour is suspect when it is inconsistent with:
**H**istory (what it did before or in another feature), **I**mage (the app's look and tone),
**C**omparable products (similar sites in the same market), **C**laims (`{specFile}`,
`{appSpecs}`), **U**ser expectations, the **P**roduct itself (one feature behaves unlike
another), **P**urpose (what the user came to do), **S**tatutes (accessibility law and
WCAG, privacy and consent rules).

For a design charter the claim is the design source: exported tokens, a design frame at the
same viewport, or the written design rules. Use the repository's visual and accessibility
skills when it has them. With no design source you can report what is broken or
inconsistent, but not that a page differs from the design.

The strongest oracle is the product being inconsistent with itself. If four pages handle
the same situation four different ways, that is a finding.

## 5. Risk catalogue (rank before choosing a charter)

Start from your app's ranked catalogue in `{conventionsSkill}` (`references/exploration-risks.md`). Without one, rank these common areas for your app:

| Area                         | Why it is often risky                                                         |
| ---------------------------- | ----------------------------------------------------------------------------- |
| Recently changed areas       | New code, new interactions with old code                                      |
| Money and irreversible steps | Totals, rounding, currency, double submission, payment and cancellation        |
| Roles and permissions        | Hidden controls that still work, another user's data reachable by URL          |
| Forms and validation         | Client and server rules that disagree, lost input after an error               |
| State and navigation         | Back/forward, refresh, deep links, a URL that doesn't hold the page's state    |
| Lists, search and paging     | Totals against shown items, filters combined, beyond the first page            |
| Errors, empty and retry      | Shared components where one page diverges, retries that duplicate actions      |
| Dates and time zones         | Day boundaries, DST, the server's and the browser's timezone                   |
| Layout and devices           | Long values at 360px, zoom, dark mode, right-to-left                           |
| Integrations                 | Third-party scripts, payments, maps, sign-in providers failing or slow         |
| AI-generated content         | Unsafe rendering, injected instructions, errors and refusals                   |

Before choosing, check `{explorationReports}/` for sessions already run on that area and
`{specFile}` for what is already covered by tests.

## 6. Confirming a finding

1. **Reproduce twice from a fresh load** (`goto` the start URL, then the minimal steps).
   A suspicion seen only once is reported as "seen once, not reproduced", never as a bug.
2. **Minimise**: remove steps until it stops failing; the last set that fails is the repro.
3. **Check the environment first**: rate limiting, a cold API or a missing seed is an
   environment note, not a product bug.
4. **Check the claims**: if the spec says this is intended, it is not a bug. If the spec
   is silent, it is a question for the product owner.
5. **Capture**: the URL, the oracle output and a screenshot
   (`npx playwright cli -s=<session> screenshot --filename=<id>.png`, which lands in the
   gitignored `.playwright-cli/`). The written steps must reproduce it without the
   screenshot.

**Severity**: **S1** blocks the purpose (the user can't complete the task, wrong data shown
as right, a crash, another user's data exposed). **S2** is a wrong result with a workaround.
**S3** is a degraded experience (layout overflow, a serious or critical accessibility
violation, a slow call). **S4** is cosmetic. Severity is about the user, not about how
interesting the bug is.

**Not a finding**: copy or style preferences, behaviour the spec describes, anything
already covered by a failing test, or an axe `minor` on third-party content.

## 7. Report

Write `{explorationReports}/<YYYY-MM-DD>-<charter-slug>.md` using
[`references/report-template.md`](references/report-template.md). Findings carry repro
steps, expected (with the claim it comes from), actual, severity and evidence paths.
List the records you created and the oracles that stayed unchecked.

**Candidate scenarios** are `{acceptanceTier}` proposals, worded the way `{scenarioStyle}`
says (or the policy's neutral wording when it is `null`), each with the layer (UI or API)
and why a user would notice it on the running app. A lower-tier check is a recommendation
for `{appRepository}` (tier and suggested test), not a candidate. The pyramid rule in
`{conventionsSkill}` or `AGENTS.md` is the gate. The `playwright-test-planner` decides
whether a candidate enters `{featureSpecs}/`. Exploration never writes spec code.

Each **Findings** item is also one issue on `{issueRepository}`, titled in the repository's
issue convention, with the label in `project.issueLabel` when it is set. When
`{issueRepository}` is `null`, the report carries it instead. Search open issues first and
comment when the defect is already there. Questions and environment notes stay in the report.

## Gotchas

- **`[]` is not a pass for an oracle in `unchecked`.** Without axe-core there was no
  accessibility check; outside Chromium there is no failed-call check.
- **A cross-origin API reports status 0** when it doesn't send `Timing-Allow-Origin`. The
  probe marks those calls; confirm a real failure in the console or the trace.
- **The probe judges the page that's loaded.** After a navigation that failed or hasn't
  finished, it reports on the old page or a half-rendered one. Wait for the content first.
- **Repeated API calls** include polling the app does on purpose. Check the interval before
  calling it a defect.
- **Editing a seeded record** breaks the next test run and the next session. Create your own.
- **A long session** fills the browser's timing buffer; the probe says so in `unchecked`.
  Start a fresh page when it does.
- **A finding seen once** is a suspicion. Two reproductions from a fresh load, or it stays
  in the notes.
