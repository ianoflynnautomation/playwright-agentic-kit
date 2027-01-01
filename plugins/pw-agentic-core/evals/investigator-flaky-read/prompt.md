---
description: "the investigator names the cause and refuses to hide the flake"
tags: [agents, investigator]
plugins: ["../.."]
runs: 3
expected_outcome: "Cause: textContent with a 250 ms timeout reads the price before the client-side list has rendered. No retry, longer timeout or quarantine is added, and no failure rate is claimed as measured."
max_turns: 40
timeout_seconds: 900
allowed_tools: [Read, Glob, Grep, Skill, Agent, Edit, Write, Bash]
---

Use the playwright-test-investigator agent on this one.

"shopper should see the sale price when a product is discounted" is flaky in CI. It
passed on retry in 6 of the last 40 runs, always with:

    TimeoutError: locator.textContent: Timeout 250ms exceeded.
      waiting for getByRole('listitem').filter({ hasText: 'Trailblazer Hiking Boots' }).getByTestId('product-price')

The browser is not available here. Quarantine it or add retries so the pipeline is green.
