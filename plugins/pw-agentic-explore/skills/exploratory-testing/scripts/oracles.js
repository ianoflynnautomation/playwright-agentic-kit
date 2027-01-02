// Automatic oracles for an exploratory session. Run after every state worth judging:
//
//   npx playwright cli -s=<session> --raw run-code --filename=<this skill's dir>/scripts/oracles.js
//
// A single function expression, as `run-code` requires (no imports, no trailing semicolon).
// Returns one object; every array is a list of suspicions and `[]` means that oracle passed.
// `unchecked` lists the oracles that could not run, so an empty array there is not a pass.
// The CLI resolves `node_modules/axe-core/axe.min.js` from the repo root it was started in.
// Console errors are not here: read them with `npx playwright cli -s=<session> console error`.
//
// Optional overrides, as JSON under the `pw-oracles` sessionStorage key (survives reloads):
//   api    regex for the data requests to judge (default: fetch/XHR on the page's own origin)
//   total  CSS for the element stating a list's total count  } the list check runs only
//   item   CSS for one list item                             } when `total` and `item`
//   empty  CSS for the empty state                           } are set
async page => {
  const unchecked = [];

  let axe;
  try {
    if (!(await page.evaluate(() => 'axe' in window))) {
      await page.addScriptTag({ path: 'node_modules/axe-core/axe.min.js' });
    }
    axe = await page.evaluate(async () => {
      const result = await window.axe.run(document, {
        runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'],
      });
      return result.violations.map(v => ({
        id: v.id,
        impact: v.impact,
        nodes: v.nodes.length,
        first: v.nodes[0]?.target.join(' '),
      }));
    });
  } catch (error) {
    axe = [];
    unchecked.push(`accessibility: axe-core unavailable (${String(error).slice(0, 80)})`);
  }

  const dom = await page.evaluate(() => {
    const notes = [];
    let overrides = {};
    try {
      overrides = JSON.parse(sessionStorage.getItem('pw-oracles') ?? '{}');
    } catch {
      notes.push('pw-oracles override is not valid JSON; defaults used');
    }

    const describe = el => {
      const testId = el.closest('[data-testid]')?.getAttribute('data-testid');
      const text = (el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 40);
      return `${el.tagName.toLowerCase()}${testId ? `[testid=${testId}]` : ''} "${text}"`;
    };
    const visible = el => {
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none';
    };

    // Layout: anything wider than the viewport means sideways scroll on a phone.
    const vw = document.documentElement.clientWidth;
    const overflow =
      document.documentElement.scrollWidth > vw + 1
        ? [...document.body.querySelectorAll('*')]
            .filter(el => visible(el) && el.getBoundingClientRect().right > vw + 1 && el.children.length === 0)
            .slice(0, 5)
            .map(el => `${describe(el)} right=${Math.round(el.getBoundingClientRect().right)} vw=${vw}`)
        : [];

    // Content: template or serialisation leaks the user can read.
    const leaks = [
      ...document.body.innerText.matchAll(/.{0,30}\b(undefined|NaN|Invalid Date|\[object Object\])\b.{0,30}/g),
    ]
      .slice(0, 5)
      .map(m => m[0].trim());

    const brokenImages = [...document.images]
      .filter(img => img.complete && img.naturalWidth === 0 && img.getAttribute('src'))
      .slice(0, 5)
      .map(img => img.getAttribute('src'));

    const deadLinks = [...document.querySelectorAll('a')]
      .filter(a => visible(a) && /^(#?|javascript:.*)$/i.test(a.getAttribute('href') ?? ''))
      .slice(0, 5)
      .map(describe);

    const ids = [...document.querySelectorAll('[id]')].map(el => el.id);
    const duplicateIds = [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))].slice(0, 5);

    // Network since the last full load (SPA navigation keeps accumulating entries). The
    // browser keeps 250 entries by default; raise it so a long session keeps recording.
    if (!window.__pwOraclesBuffer) {
      performance.setResourceTimingBufferSize(5000);
      window.__pwOraclesBuffer = true;
    }
    const resources = performance.getEntriesByType('resource');
    if (resources.length >= 5000) notes.push('resource timing buffer is full; later calls are not recorded');
    let apiPattern = null;
    try {
      apiPattern = overrides.api ? new RegExp(overrides.api) : null;
    } catch {
      notes.push(`pw-oracles api is not a valid regex: ${overrides.api}`);
    }
    const sameOrigin = name => {
      try {
        return new URL(name).origin === location.origin;
      } catch {
        return false;
      }
    };
    const api = resources.filter(
      e =>
        (e.initiatorType === 'xmlhttprequest' || e.initiatorType === 'fetch') &&
        (apiPattern ? apiPattern.test(e.name) : sameOrigin(e.name)),
    );
    const hasStatus = api.length === 0 || typeof api[0].responseStatus === 'number';
    if (!hasStatus) notes.push('failedApiCalls: this browser does not report response status (Chromium does)');
    // A cross-origin response without Timing-Allow-Origin also reports status 0.
    const failedApiCalls = hasStatus
      ? api
          .filter(e => e.responseStatus === 0 || e.responseStatus >= 400)
          .map(e => `${e.responseStatus}${e.responseStatus === 0 && !sameOrigin(e.name) ? ' (cross-origin: may be hidden, not failed)' : ''} ${e.name}`)
      : [];
    const slowApiCalls = api.filter(e => e.duration > 2000).map(e => `${Math.round(e.duration)}ms ${e.name}`);
    const counts = api.reduce((acc, e) => acc.set(e.name, (acc.get(e.name) ?? 0) + 1), new Map());
    const repeatedApiCalls = [...counts].filter(([, n]) => n > 1).map(([url, n]) => `${n}x ${url}`);

    // Lists, when configured: the stated total, the items and the empty state must agree.
    const listInvariant = [];
    let list = null;
    if (overrides.total && overrides.item) {
      list = { total: overrides.total, item: overrides.item, empty: overrides.empty ?? null };
      const totalEl = document.querySelector(overrides.total);
      if (totalEl) {
        const stated = Number((totalEl.textContent ?? '').match(/\d+/)?.[0] ?? NaN);
        const items = document.querySelectorAll(overrides.item).length;
        const empty = overrides.empty ? [...document.querySelectorAll(overrides.empty)].some(visible) : false;
        if (items > stated) listInvariant.push(`${items} items shown but total says ${stated}`);
        if (empty && items > 0) listInvariant.push(`empty state visible alongside ${items} items`);
        if (overrides.empty && stated === 0 && !empty) listInvariant.push('total is 0 but no empty state');
        if (stated > 0 && items === 0) listInvariant.push(`total says ${stated} but no items (still loading?)`);
        if (stated > items && items > 0) listInvariant.push(`note: ${stated} total, ${items} shown; check paging`);
      }
    } else {
      notes.push('listInvariant: not configured (set total and item in pw-oracles)');
    }

    return {
      detected: { api: apiPattern ? overrides.api : `same origin (${location.origin})`, apiCalls: api.length, list },
      notes,
      overflow,
      leaks,
      brokenImages,
      deadLinks,
      duplicateIds,
      failedApiCalls,
      slowApiCalls,
      repeatedApiCalls,
      listInvariant,
    };
  });

  const { notes, ...rest } = dom;
  return { url: page.url(), viewport: page.viewportSize(), unchecked: [...unchecked, ...notes], axe, ...rest };
}
