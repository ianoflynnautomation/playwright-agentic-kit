---
name: exploratory-testing
description: >-
  Charter-based exploratory testing in a live browser: charters, time-boxed sessions,
  heuristics, oracles, a risk catalogue, confirming findings and the report. Use to
  explore, bug-hunt or find what scripted tests miss; not for planning scenarios or
  writing tests.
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
- Explore the basket at 360, 768 and 1280px in both themes against the exported design tokens to discover design drift.
- Explore deep links with malformed query parameters to discover crashes and silent wrong results.

A charter names one target and one risk. "Test the app" is not a charter. If you were
given none, pick the highest-ranked unexplored row in §5 and state it at the top of the report.

## 2. Session shape (SBTM)

- **Budget**: default 60 browser actions or 30 minutes, whichever comes first. Stop
  when you hit it. A long session finds less per minute than two short ones.
- **Split of effort**: aim for most of the session in test design and execution. Time
  spent investigating a bug or fighting setup is recorded separately in the report.
- **Session sheet**: keep running notes as you go: what you tried, what you saw, and
  what you would try next. The report is built from these notes, not from memory.
- **Opportunity**: when you notice something off-charter, write it under "Follow-up
  charters" and carry on with the charter. Don't chase it.

## 3. Heuristics: what to vary

**SFDPOT** (one row = one direction to push):

| Letter     | Ask                     | Examples                                                       |
| ---------- | ----------------------- | -------------------------------------------------------------- |
| Structure  | What is it made of?     | Lazy route chunks, cards, header totals, filters, footer links |
| Function   | What does it do?        | Search, filters, sort, reset, retry, theme toggle              |
| Data       | What does it process?   | Long names, accented letters, apostrophes, emoji, empty fields |
| Platform   | What does it depend on? | Feature-flag fetch, route chunk, API, viewport, colour scheme  |
| Operations | How is it used?         | Deep links, refresh, back/forward, new tab, slow mobile        |
| Time       | What changes over time? | Dates near midnight, DST changes, the app's timezone, expiry   |

Your app's own examples are in `{conventionsSkill}` (`references/exploration-risks.md`), when it has one.

**Interrupts and state**: refresh mid-load; back/forward after each filter change;
open the current URL in a new tab and compare it with the original; change a filter
while the previous request is still in flight; clear search with the filter still set;
resize across the mobile breakpoint mid-interaction; toggle theme then reload.

**Input**: empty, one char, a partial seeded name (the suite's partial-name constants), the full
name in other case, leading and trailing spaces, `%`, `'`, `<b>`, 200 chars,
accented vs unaccented (`Eire` vs `Éire`).

**Tours** (pick one per session): the _landmark_ tour (every route via nav only), the
_back-alley_ tour (least-used controls: footer, support modal, external links), the
_saboteur_ tour (break the network with mocks), the _couch-potato_ tour (do nothing:
let a page sit, and reload with a cold cache).

## 4. Oracles: how you know something is wrong

**Automatic, after every state worth judging.** Run both:

```sh
npx playwright cli -s=<session> --raw run-code --filename=<skills dir>/exploratory-testing/scripts/oracles.js
npx playwright cli -s=<session> console error
```

The probe returns arrays: axe WCAG 2.1 A/AA violations, horizontal overflow, leaked
`undefined`/`NaN`/`Invalid Date`/`[object Object]`, broken images, dead links, duplicate
ids, failed/slow/repeated API calls, and the list-page invariant (stated total vs cards
vs empty state, for pages that use the test ids named in the script). `[]` means pass. Probe results are suspicions: confirm each one (§6).

**Judgement (HICCUPPS).** A behaviour is suspect when it is inconsistent with:
**H**istory (what it did before or in another feature), **I**mage (the app's look and tone),
**C**omparable products (similar sites in the same market), **C**laims (`{featureSpecs}/<f>.md`,
`{appSpecs}/features/`), **U**ser expectations, the **P**roduct itself (one feature
behaves unlike another), **P**urpose (what the visitor came to do), **S**tatutes
(WCAG, GDPR on external links and tracking).

For a design charter the claim is the design source: exported tokens, a design frame at the
same viewport, or the written design rules. Use the repository's visual and accessibility
skills when it has them. With no design source you can report what is broken or
inconsistent, but not that a page differs from the design.

The strongest oracle is the product being inconsistent with itself. If the list
pages handle the same situation four different ways, that is a finding.

## 5. Risk catalogue (rank before choosing a charter)

Start from your app's ranked catalogue in `{conventionsSkill}` (`references/exploration-risks.md`). Without one, rank these common areas for your app:

| Area                       | Why it is often risky                                                    |
| -------------------------- | ------------------------------------------------------------------------ |
| Filter / search / URL sync | Client-side and server-side filtering combined; back/forward; deep links |
| Boot path                  | Flags, route chunks and data loading in parallel; rate limits on startup |
| Error, empty, retry states | Shared list components where one page diverges                           |
| Paging beyond page 1       | Full datasets; header totals against shown items                         |
| Dates and time zones       | Upcoming-only rules, DST, the server's and the browser's timezone        |
| Mobile layout              | Long names, badges and filters at 360px                                  |
| Theme and persistence      | Default theme, stored preferences, `prefers-color-scheme` fallback       |
| External links and modals  | Outbound links, focus traps, Escape                                      |

Before choosing, check `{explorationReports}/` for sessions already run on that area and
`{featureSpecs}/<f>.md` for what is already covered by tests.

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

**Severity**: **S1** blocks the purpose (no listings, wrong data shown as right, crash).
**S2** is a wrong result with a workaround (filter ignored after back, count wrong). **S3**
is a degraded experience (layout overflow, a11y serious/critical, a slow call). **S4** is
cosmetic. Severity is about the visitor, not about how interesting the bug is.

**Not a finding**: copy or style preferences, behaviour the spec describes, anything
already covered by a failing test, or an axe `minor` on third-party content.

## 7. Report

Write `{explorationReports}/<YYYY-MM-DD>-<charter-slug>.md` using
[`references/report-template.md`](references/report-template.md). Findings carry repro
steps, expected (with the claim it comes from), actual, severity and evidence paths.
**Candidate scenarios** are `{acceptanceTier}` proposals in `<actor> should <outcome> [when <context>]`
form, each with the layer (UI or API) and why a visitor would notice it on the running app. A lower-tier check is a recommendation for `{appRepository}` (tier and suggested test), not a candidate. The pyramid rule in `{conventionsSkill}` is the gate. The
`playwright-test-planner` decides whether a candidate enters `{featureSpecs}/`. Exploration
never writes spec code.

Each **Findings** item is also one GitHub issue on `{issueRepository}`,
titled `fix: …`, with the label in `project.issueLabel` when it is set. When
`{issueRepository}` is `null`, the report carries it instead. Search open issues first and comment when the
defect is already there. Questions and environment notes stay in the report.
