// Boot-path profile of the current route, measured the way a visitor gets it: cold cache,
// once on desktop and once on a throttled phone (Lighthouse-style "slow 4G", 4x CPU).
//
//   npx playwright cli -s=<session> --raw run-code --filename=<this skill's dir>/scripts/boot-profile.js
//
// Chromium only (it uses CDP). A single function expression, as `run-code` requires
// (no imports, no trailing semicolon). Reloads the page twice and leaves throttling off.
//
// Detection is generic (ARIA landmarks and common elements). Override it for one session
// by storing JSON under sessionStorage key "pw-devtools" (it survives the reloads):
//   { "shell": "<css>", "content": "<css>", "flags": "<regex>", "api": "<regex>" }
// The result's `detected` field shows what was used and which element matched.
async page => {
  const overrides = await page.evaluate(() => {
    try {
      return JSON.parse(sessionStorage.getItem('pw-devtools') || '{}');
    } catch {
      return {};
    }
  });
  const SHELL = overrides.shell || 'header, nav, [role="navigation"], [role="banner"]';
  // Default content: the first meaningful element inside the main landmark. On a list page
  // a heading can paint before the data arrives; override `content` with the row or card.
  const CONTENT =
    overrides.content ||
    'main :is(li, [role="row"], [role="listitem"], article, [role="article"], table, img, p, h1, h2), [role="main"] :is(li, [role="row"], article, p, h1, h2)';
  const FLAGS = new RegExp(overrides.flags || 'feature-?flags?|/flags\\b|launchdarkly|unleash|growthbook|optimizely', 'i');
  const API = new RegExp(overrides.api || '/(api|graphql)(/|\\?|$)', 'i');
  const TIMEOUT_MS = 45_000;
  const PROFILES = {
    desktop: { latency: 0, downloadThroughput: -1, uploadThroughput: -1, cpu: 1 },
    slow4g: { latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8, cpu: 4 },
  };
  // Lab budgets, not field data. Desktop uses the Web Vitals / Lighthouse "good" thresholds;
  // slow4g is a looser starting point. Replace both with the application's own baselines.
  const BUDGETS = {
    desktop: { shellMs: 2000, contentMs: 3000, lcpMs: 2500, cls: 0.1, tbtMs: 200 },
    slow4g: { shellMs: 6000, contentMs: 8000, lcpMs: 4000, cls: 0.1, tbtMs: 600 },
  };
  // LCP and CLS keep moving after first content; read them once they have been quiet.
  const VITALS_QUIET_MS = 2000;

  const describe = async selector => {
    try {
      return await page
        .locator(selector)
        .first()
        .evaluate(el => el.outerHTML.replace(/\s+/g, ' ').slice(0, 100));
    } catch {
      return null;
    }
  };

  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Performance.enable');

  const measure = async name => {
    const p = PROFILES[name];
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: p.latency,
      downloadThroughput: p.downloadThroughput,
      uploadThroughput: p.uploadThroughput,
    });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: p.cpu });

    const started = Date.now();
    await page.reload({ waitUntil: 'commit' });
    let shellMs = null;
    let contentMs = null;
    try {
      await page.locator(SHELL).first().waitFor({ state: 'attached', timeout: TIMEOUT_MS });
      shellMs = Date.now() - started;
    } catch {
      return { error: `shell not found within ${TIMEOUT_MS} ms: ${SHELL}. Set "shell" in the overrides.` };
    }
    try {
      await page.locator(CONTENT).first().waitFor({ state: 'visible', timeout: TIMEOUT_MS });
      contentMs = Date.now() - started;
    } catch {
      return { shellMs, error: `content not visible within ${TIMEOUT_MS} ms: ${CONTENT}. Set "content" in the overrides.` };
    }

    const inPage = await page.evaluate(
      async ({ quietMs, flagsSource, apiSource }) => {
        const flagsRe = new RegExp(flagsSource, 'i');
        const apiRe = new RegExp(apiSource, 'i');
        let lcp = null;
        let cls = 0;
        const longTasks = [];
        await new Promise(resolve => {
          const observers = [];
          let quiet;
          const restartQuietWindow = () => {
            clearTimeout(quiet);
            quiet = setTimeout(() => {
              observers.forEach(o => o.disconnect());
              resolve();
            }, quietMs);
          };
          const watch = (type, onEntries) => {
            try {
              const observer = new PerformanceObserver(list => {
                onEntries(list.getEntries());
                restartQuietWindow();
              });
              observer.observe({ type, buffered: true });
              observers.push(observer);
            } catch {
              // Entry type not supported; that metric stays at its default.
            }
          };
          watch('largest-contentful-paint', e => {
            lcp = e.at(-1)?.startTime ?? lcp;
          });
          watch('layout-shift', e => {
            cls += e.filter(s => !s.hadRecentInput).reduce((n, s) => n + s.value, 0);
          });
          watch('longtask', e => longTasks.push(...e.map(t => t.duration)));
          restartQuietWindow();
        });

        const nav = performance.getEntriesByType('navigation')[0];
        const res = performance.getEntriesByType('resource');
        const round = n => (n == null ? null : Math.round(n));
        const span = e => (e ? { start: round(e.startTime), end: round(e.responseEnd), ms: round(e.duration) } : null);
        const kb = n => Math.round(n / 1024);
        const flags = res.find(e => flagsRe.test(e.name));
        const scripts = res.filter(e => e.initiatorType === 'script' || /\.m?js(\?|$)/.test(e.name));
        // With an ES-module entry, anything starting after the entry module arrived was
        // requested dynamically (route chunks). Classic bundles can't be split this way.
        const entryUrl = document.querySelector('script[type="module"][src]')?.src;
        const entry = scripts.find(e => e.name === entryUrl);
        const routeChunks = entry
          ? scripts
              .filter(e => e.startTime >= entry.responseEnd)
              .map(e => ({ ...span(e), file: e.name.split('/').pop(), kb: kb(e.transferSize) }))
          : null;
        const apiCalls = res
          .filter(e => apiRe.test(e.name) && !flagsRe.test(e.name))
          .map(e => ({ ...span(e), url: e.name.replace(location.origin, '') }));
        return {
          ttfbMs: round(nav?.responseStart),
          domContentLoadedMs: round(nav?.domContentLoadedEventEnd),
          lcpMs: round(lcp),
          cls: Math.round(cls * 1000) / 1000,
          tbtMs: round(longTasks.reduce((n, d) => n + Math.max(0, d - 50), 0)),
          longTasks: longTasks.length,
          bootChain: {
            document: span(nav),
            featureFlags: span(flags),
            routeChunks,
            routeChunksNote: entry ? undefined : 'No ES-module entry script: dynamic chunks not detected.',
            apiCalls,
          },
          js: {
            files: scripts.length,
            transferKb: kb(scripts.reduce((n, e) => n + e.transferSize, 0)),
            largest: [...scripts]
              .sort((a, b) => b.transferSize - a.transferSize)
              .slice(0, 3)
              .map(e => `${e.name.split('/').pop()} ${kb(e.transferSize)}kB`),
          },
          requests: res.length,
        };
      },
      { quietMs: VITALS_QUIET_MS, flagsSource: FLAGS.source, apiSource: API.source },
    );

    const { metrics } = await cdp.send('Performance.getMetrics');
    const metric = key => metrics.find(m => m.name === key)?.value ?? null;
    const runtime = {
      jsHeapMb: Math.round((metric('JSHeapUsedSize') ?? 0) / 1048576),
      domNodes: metric('Nodes'),
      layouts: metric('LayoutCount'),
      styleRecalcs: metric('RecalcStyleCount'),
      scriptMs: Math.round((metric('ScriptDuration') ?? 0) * 1000),
    };

    const budget = BUDGETS[name];
    const measured = { shellMs, contentMs, lcpMs: inPage.lcpMs, cls: inPage.cls, tbtMs: inPage.tbtMs };
    const overBudget = Object.entries(budget)
      .filter(([key, limit]) => measured[key] != null && measured[key] > limit)
      .map(([key, limit]) => `${key} ${measured[key]} > ${limit}`);
    return { shellMs, contentMs, overBudget, ...inPage, runtime };
  };

  try {
    const desktop = await measure('desktop');
    const slow4g = desktop.error ? { skipped: 'desktop run failed' } : await measure('slow4g');
    return {
      url: page.url(),
      detected: {
        shell: SHELL,
        shellMatched: await describe(SHELL),
        content: CONTENT,
        contentMatched: await describe(CONTENT),
        flags: FLAGS.source,
        api: API.source,
        overridden: Object.keys(overrides),
      },
      desktop,
      slow4g,
    };
  } finally {
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 0,
      downloadThroughput: -1,
      uploadThroughput: -1,
    });
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: false });
    await cdp.detach();
  }
}
