// Memory and listener leak check across client-side navigation: clicks through the
// navigation links for several rounds (no reloads, so the single-page app's heap
// persists), forces GC, and samples heap, DOM nodes, listeners and documents per round.
//
//   npx playwright cli -s=<session> --raw run-code --filename=<this skill's dir>/scripts/leak-check.js
//
// Chromium only (CDP). Single function expression, no trailing semicolon. Growth that
// keeps climbing after round 1 (the warm-up) is a leak suspect. A one-off step is caching.
//
// Links that sign out, delete, or leave the origin are skipped. Override detection for one
// session with JSON under sessionStorage key "pw-devtools":
//   { "navLinks": "<css for the links>", "content": "<css>", "skip": "<regex on href or text>" }
async page => {
  const overrides = await page.evaluate(() => {
    try {
      return JSON.parse(sessionStorage.getItem('pw-devtools') || '{}');
    } catch {
      return {};
    }
  });
  const ROUNDS = 5;
  const MAX_ROUTES = 10;
  const NAV_LINKS = overrides.navLinks || 'nav a[href], [role="navigation"] a[href], header a[href]';
  const CONTENT = overrides.content || 'main :is(li, [role="row"], article, table, p, h1, h2)';
  const SKIP = new RegExp(overrides.skip || 'log-?out|sign-?out|log-?off|delete|remove|unsubscribe|reset', 'i');

  const links = (
    await page.locator(NAV_LINKS).evaluateAll((anchors, skipSource) => {
      const skip = new RegExp(skipSource, 'i');
      const seen = new Set();
      return anchors
        .map(a => ({ href: a.getAttribute('href'), url: new URL(a.href, location.href), text: a.textContent.trim() }))
        .filter(({ href, url, text }) => {
          if (!href || href.startsWith('#') || url.origin !== location.origin) return false;
          if (skip.test(href) || skip.test(text) || seen.has(href)) return false;
          seen.add(href);
          return true;
        })
        .map(({ href, text }) => ({ href, text }));
    }, SKIP.source)
  ).slice(0, MAX_ROUTES);

  if (links.length < 2) {
    return {
      error: `Found ${links.length} navigation link(s) with "${NAV_LINKS}". Set "navLinks" in the overrides.`,
    };
  }

  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Performance.enable');
  await cdp.send('HeapProfiler.enable');

  const sample = async label => {
    await cdp.send('HeapProfiler.collectGarbage');
    const { metrics } = await cdp.send('Performance.getMetrics');
    const value = key => metrics.find(m => m.name === key)?.value ?? 0;
    return {
      label,
      jsHeapKb: Math.round(value('JSHeapUsedSize') / 1024),
      domNodes: value('Nodes'),
      listeners: value('JSEventListeners'),
      documents: value('Documents'),
    };
  };

  const samples = [await sample('start')];
  try {
    for (let round = 1; round <= ROUNDS; round += 1) {
      for (const { href } of links) {
        const target = new URL(href, page.url()).pathname;
        await page.locator(NAV_LINKS).and(page.locator(`[href="${href}"]`)).first().click();
        // The previous page's content is still visible until the route changes.
        await page.waitForURL(url => url.pathname === target, { timeout: 30_000 }).catch(() => {});
        await page.locator(CONTENT).first().waitFor({ state: 'visible', timeout: 30_000 });
      }
      samples.push(await sample(`round ${round}`));
    }
  } finally {
    await cdp.detach();
  }

  const keys = ['jsHeapKb', 'domNodes', 'listeners', 'documents'];
  const afterWarmup = samples.slice(2);
  const growth = key => {
    const first = samples[1][key];
    const last = samples.at(-1)[key];
    const rising = afterWarmup.every((s, i) => i === 0 || s[key] >= afterWarmup[i - 1][key]);
    return { fromRound1: first, last, delta: last - first, risingEveryRound: rising };
  };
  const suspects = keys.filter(key => {
    const g = growth(key);
    return g.risingEveryRound && g.delta > Math.max(1, g.fromRound1 * 0.1);
  });
  return {
    detected: { navLinks: NAV_LINKS, content: CONTENT, skip: SKIP.source, overridden: Object.keys(overrides) },
    routes: links,
    rounds: ROUNDS,
    samples,
    growth: Object.fromEntries(keys.map(k => [k, growth(k)])),
    suspects,
  };
}
