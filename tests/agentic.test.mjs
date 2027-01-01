// The agentic tool: scenario status, run evidence and the integrity gate.
// Run: npm test
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { findAssertions, findFunctions, findTests, scan } from '../packages/agentic-tools/lib/source.mjs';

const BIN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/agentic-tools/bin/agentic.mjs');
const made = [];
after(() => made.forEach(dir => rmSync(dir, { recursive: true, force: true })));

const SPEC = 'specs/features/orders.md';
const TEST = 'tests/features/orders/orders.ui.acceptance.spec.ts';
const PAGE = 'src/ui/pages/orders/orders.page.ts';
const DATA = 'tests/features/orders/expected.ts';

const block = (title, extra = '') => `#### ${title}

- Covers: #1
- Oracle: the seeded order.
- Steps:
  1. When a shopper opens the order
- Expected results:
  - Then the total is shown
- Why: a wrong total is a lost sale.
${extra}
Test design: UI · seeded
`;

const SPEC_TEXT = `# Orders

**Slice**: \`tests/features/orders/\`

## Scenarios

- UI-1 · shopper should see the total · #1
- UI-2 · shopper should see the items · #1
- UI-3 withdrawn: "shopper should see the old banner"

## Planned

${block('UI-1 · shopper should see the total')}
${block('UI-4 · shopper should cancel')}
${block('UI-5 · shopper should reorder')}
${block('UI-6 · shopper should export', '- Status: deferred')}
${block('UI-3 · shopper should see the old banner')}
${block('UI-7 · shopper should pay later')}
#### UI-8 · shopper should rate the order

- Covers: #1

## Held for a product decision

- shopper should pay later
`;

const TEST_TEXT = `// spec: specs/features/orders.md
import { test, expect } from './fixtures';

test('shopper should see the total', async ({ page, orderPage }) => {
  await test.step('When a shopper opens the order', async () => {
    await orderPage.open();
  });
  await test.step('Then the total is shown', async () => {
    await expect(page.getByTestId('total')).toHaveText(ORDER.total);
    await orderPage.expectCurrency('EUR');
  });
});

test('shopper should see the items', async ({ page }) => {
  await expect(page.getByRole('listitem')).toHaveCount(3, { timeout: 5_000 });
});
`;

const PAGE_TEXT = `export class OrderPage {
  async open(): Promise<void> {
    await this.page.goto('/order');
  }

  async expectCurrency(code: string): Promise<void> {
    await expect(this.currency).toHaveText(code);
  }

  async expectLines(): Promise<void> {
    await expect(this.lines).toHaveCount(2);
  }
}
`;

function git(dir, ...args) {
  const run = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...args], {
    cwd: dir,
    encoding: 'utf8',
  });
  assert.equal(run.status, 0, run.stderr);
}

const put = (dir, file, text) => {
  mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
  writeFileSync(path.join(dir, file), text);
};
const change = (dir, file, from, to) => {
  const text = readFileSync(path.join(dir, file), 'utf8');
  assert.ok(text.includes(from), `${file} has no "${from}"`);
  writeFileSync(
    path.join(dir, file),
    text.replace(from, () => to),
  );
};

/** A committed suite with one feature. */
function suite(config = {}) {
  const dir = realpathSync(mkdtempSync(path.join(tmpdir(), 'agentic-')));
  made.push(dir);
  put(dir, 'agentic.config.json', JSON.stringify({ project: { repeatEach: 2 }, ...config }));
  put(dir, '.gitignore', '.agentic/\nbin/\n');
  put(dir, SPEC, SPEC_TEXT);
  put(dir, TEST, TEST_TEXT);
  put(dir, PAGE, PAGE_TEXT);
  put(dir, DATA, "export const ORDER = { total: '€45.00', items: 3 } as const;\n");
  assert.equal(agentic(dir, ['approve', 'orders', 'UI-1', 'UI-4']).status, 0);
  git(dir, 'init', '-q');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-qm', 'baseline');
  return dir;
}

function agentic(dir, args, env = {}) {
  return spawnSync(process.execPath, [BIN, ...args], {
    cwd: dir,
    encoding: 'utf8',
    env: { ...process.env, GITHUB_ACTIONS: '', GITHUB_STEP_SUMMARY: '', PW_MUTANT: '', ...env },
  });
}

function findings(dir, ...extra) {
  const run = agentic(dir, ['gate', '--base', 'HEAD', '--json', ...extra]);
  assert.equal(run.status, 0, run.stderr);
  return JSON.parse(run.stdout).findings;
}
const rules = list => list.map(item => `${item.level}:${item.rule}`);

describe('agentic status and show', () => {
  const dir = suite();
  test('each scenario is in one set', () => {
    const run = agentic(dir, ['status', 'orders', '--json']);
    const rows = JSON.parse(run.stdout).features[0].scenarios;
    assert.deepEqual(Object.fromEntries(rows.map(row => [row.title, row.set])), {
      'shopper should see the total': 'implemented',
      'shopper should cancel': 'approved',
      'shopper should reorder': 'proposed',
      'shopper should export': 'skipped',
      'shopper should see the old banner': 'skipped',
      'shopper should pay later': 'skipped',
      'shopper should rate the order': 'incomplete',
    });
    assert.equal(rows[0].test, `${TEST}:4`);
    assert.equal(rows[1].layer, 'UI');
  });
  test('show prints one block', () => {
    const run = agentic(dir, ['show', 'orders', 'should cancel']);
    assert.match(run.stdout, /· approved · approval: approved\n\n#### UI-4 · shopper should cancel/);
    assert.doesNotMatch(run.stdout, /reorder/);
  });
  test('an ambiguous title is an error that lists the matches', () => {
    const run = agentic(dir, ['show', 'orders', 'shopper should']);
    assert.equal(run.status, 2);
    assert.match(run.stderr, /7 scenarios match/);
  });
  test('a feature name cannot leave the spec folder', () =>
    assert.equal(agentic(dir, ['status', '../../etc/passwd']).status, 2));
});

describe('agentic gate: changes that weaken a test', () => {
  const cases = [
    ['a looser matcher', TEST, '.toHaveText(ORDER.total)', '.toBeVisible()', 'weaker:assertion-loosened'],
    ['a pattern for a value', TEST, 'toHaveText(ORDER.total)', 'toHaveText(/€/)', 'weaker:assertion-loosened'],
    ['a removed assertion', TEST, "    await orderPage.expectCurrency('EUR');\n", '', 'weaker:assertion-removed'],
    ['a looser page object', PAGE, 'toHaveCount(2)', 'toBeVisible()', 'weaker:assertion-loosened'],
    ['an emptied page object', PAGE, 'await expect(this.lines).toHaveCount(2);', '', 'weaker:assertion-removed'],
    [
      'a skip',
      TEST,
      "test('shopper should see the items'",
      "test.skip('shopper should see the items'",
      'weaker:hides-a-failure',
    ],
    ['a raised timeout', TEST, '5_000', '60_000', 'weaker:timeout-raised'],
    ['a changed oracle', SPEC, 'the seeded order.', 'whatever the page says.', 'weaker:block-changed'],
    ['another expected value', TEST, 'toHaveCount(3,', 'toHaveCount(4,', 'review:expected-value-changed'],
    ['another expected constant', DATA, '€45.00', '€20.00', 'review:expected-data-changed'],
  ];
  for (const [name, file, from, to, expected] of cases) {
    test(name, () => {
      const dir = suite();
      change(dir, file, from, to);
      assert.ok(rules(findings(dir)).includes(expected), JSON.stringify(findings(dir)));
    });
  }

  test('a deleted test that its spec still lists', () => {
    const dir = suite();
    change(dir, TEST, TEST_TEXT.slice(TEST_TEXT.indexOf("test('shopper should see the items'")), '');
    assert.deepEqual(rules(findings(dir)), ['weaker:test-removed']);
  });
  test('a smaller set of files to check', () => {
    const dir = suite();
    put(dir, 'agentic.config.json', JSON.stringify({ project: { repeatEach: 1 }, paths: { tests: 'e2e' } }));
    const found = findings(dir).find(item => item.rule === 'gate-config-changed');
    assert.equal(found.level, 'weaker');
    assert.match(found.message, /paths, repeatEach/);
  });
  test('a new, untracked test that asserts nothing', () => {
    const dir = suite();
    put(dir, 'tests/features/orders/more.spec.ts', "test('shopper should reorder', async () => {});\n");
    assert.deepEqual(rules(findings(dir)), ['weaker:no-assertion', 'weaker:unapproved-test']);
  });
});

describe('agentic gate: changes that do not', () => {
  const quiet = (name, edit, expected = []) =>
    test(name, () => {
      const dir = suite();
      edit(dir);
      assert.deepEqual(rules(findings(dir)), expected);
    });
  quiet('no change', () => {});
  quiet('formatting and comments', dir =>
    change(
      dir,
      TEST,
      '.toHaveText(ORDER.total)',
      '\n      // the total\n      .toHaveText(\n        ORDER.total,\n      )',
    ),
  );
  quiet('a new method before an old one', dir =>
    change(
      dir,
      PAGE,
      '  async expectCurrency',
      '  async close(): Promise<void> {\n    await this.x.click();\n  }\n\n  async expectCurrency',
    ),
  );
  quiet('a file that moved', dir => git(dir, 'mv', TEST, 'tests/features/orders/total.ui.acceptance.spec.ts'));
  quiet('the word skip in a comment', dir =>
    change(dir, TEST, 'await orderPage.open();', 'await orderPage.open(); // not test.skip'),
  );
  quiet('design notes of an approved block', dir =>
    change(dir, SPEC, 'Test design: UI · seeded', 'Test design: UI · seeded twice'),
  );
  quiet(
    'an assertion moved into a new helper',
    dir => {
      change(
        dir,
        TEST,
        "await expect(page.getByRole('listitem')).toHaveCount(3, { timeout: 5_000 });",
        'await readItems(page);',
      );
      change(
        dir,
        TEST,
        "test('shopper should see the total'",
        "async function readItems(page: Page): Promise<void> {\n  await expect(page.getByRole('listitem')).toHaveCount(3, { timeout: 5_000 });\n}\n\ntest('shopper should see the total'",
      );
    },
    // The test itself shows no assertion now, so that is still reported.
    ['weaker:no-assertion', 'review:assertion-moved'],
  );
});

describe('agentic approve and revoke', () => {
  const RECORDS = 'specs/approvals/orders.json';
  const SPEC_CHECK = path.resolve(path.dirname(BIN), 'spec-check.mjs');
  const specCheck = dir => spawnSync(process.execPath, [SPEC_CHECK], { cwd: dir, encoding: 'utf8' }).stdout;
  const setOf = (dir, id) =>
    JSON.parse(agentic(dir, ['status', 'orders', '--json']).stdout).features[0].scenarios.find(row => row.id === id)
      .set;

  test('an edit ends an approval, and approving again restores it', () => {
    const dir = suite();
    const edit = [
      SPEC,
      '#### UI-4 · shopper should cancel\n\n- Covers: #1',
      '#### UI-4 · shopper should cancel\n\n- Covers: #2',
    ];
    change(dir, ...edit);
    assert.equal(setOf(dir, 'UI-4'), 'changed');
    assert.deepEqual(rules(findings(dir)), ['weaker:block-changed']);
    assert.equal(agentic(dir, ['approve', 'orders', 'UI-4']).status, 0);
    assert.equal(setOf(dir, 'UI-4'), 'approved');
    assert.deepEqual(rules(findings(dir)), ['review:approval-added', 'review:block-changed']);
  });
  test('an edited oracle of a tested scenario fails spec:check and the strict gate', () => {
    const dir = suite();
    assert.doesNotMatch(specCheck(dir), /after it was approved/);
    change(dir, SPEC, 'the seeded order.', 'whatever the page says.');
    assert.match(specCheck(dir), /UI-1 was edited after it was approved/);
    assert.equal(agentic(dir, ['gate', '--base', 'HEAD', '--strict']).status, 1);
  });
  test('one bad name approves nothing', () => {
    for (const bad of ['UI-8', 'UI-3', 'UI-99']) {
      const dir = suite();
      assert.equal(agentic(dir, ['approve', 'orders', 'UI-5', bad]).status, 2);
      assert.equal(setOf(dir, 'UI-5'), 'proposed');
    }
  });
  test('a revoked scenario is proposed again', () => {
    const dir = suite();
    assert.equal(agentic(dir, ['revoke', 'orders', 'UI-4']).status, 0);
    assert.equal(setOf(dir, 'UI-4'), 'proposed');
    assert.deepEqual(rules(findings(dir)), ['review:approval-removed']);
  });
  test('removing a scenario but keeping its approval is weaker', () => {
    const dir = suite();
    const start = SPEC_TEXT.indexOf('#### UI-4');
    change(dir, SPEC, SPEC_TEXT.slice(start, SPEC_TEXT.indexOf('#### UI-5')), '');
    assert.deepEqual(rules(findings(dir)), ['weaker:block-removed']);
    assert.match(specCheck(dir), /approves UI-4, which has no scenario block/);
  });
  test('a records file that cannot be read stops the tool', () => {
    const dir = suite();
    put(dir, RECORDS, '{');
    assert.equal(agentic(dir, ['status', 'orders']).status, 2);
    assert.match(specCheck(dir), /cannot be read/);
  });
});

describe('agentic accept', () => {
  test('an accepted finding passes the strict gate, in that change only', () => {
    const dir = suite();
    const loosen = () => change(dir, TEST, '.toHaveText(ORDER.total)', '.toBeVisible()');
    const strict = () => agentic(dir, ['gate', '--base', 'HEAD', '--strict']).status;
    loosen();
    const [{ id }] = findings(dir);
    const accept = ['accept', id, '--base', 'HEAD'];
    assert.equal(agentic(dir, accept).status, 2, 'a reason is required');
    assert.equal(agentic(dir, [...accept, '--reason', 'the total moved']).status, 0);
    assert.equal(strict(), 0);
    assert.deepEqual(rules(findings(dir)), ['accepted:assertion-loosened']);

    git(dir, 'add', '-A');
    git(dir, 'commit', '-qm', 'accepted');
    change(dir, TEST, '.toBeVisible()', '.toHaveText(ORDER.total)');
    git(dir, 'commit', '-qam', 'restored');
    loosen();
    assert.equal(strict(), 1);
  });
});

describe('agentic migrate', () => {
  const OLD = `# Orders

**Slice**: \`tests/features/orders/\`

## Scenarios

### UI

1. shopper should see the total (\`@smoke\`) · #1

- 2 withdrawn: "shopper should see the old banner"

3. shopper should see the items · #1

### API

1. client should read the order · #1

## Planned

${block('shopper should see the total')}
${block('shopper should cancel', '- Status: approved')}
${block('shopper should reorder')}`;

  test('numbers become ids, and approved and tested scenarios get a record', () => {
    const dir = suite();
    rmSync(path.join(dir, 'specs/approvals'), { recursive: true });
    put(dir, SPEC, OLD);
    assert.equal(agentic(dir, ['migrate']).status, 0);
    assert.equal(readFileSync(path.join(dir, SPEC), 'utf8'), OLD, 'a dry run writes nothing');
    assert.equal(agentic(dir, ['migrate', '--write']).status, 0);
    const text = readFileSync(path.join(dir, SPEC), 'utf8');
    assert.match(text, /- UI-1 · shopper should see the total .*\n- UI-2 withdrawn.*\n- UI-3 · shopper/);
    assert.match(text, /- API-1 · client should read the order/);
    assert.match(text, /#### UI-1 · shopper should see the total\n/);
    assert.match(text, /#### UI-4 · shopper should cancel\n/);
    assert.match(text, /#### UI-5 · shopper should reorder\n/);
    assert.doesNotMatch(text, /Status: approved/);
    const { scenarios } = JSON.parse(readFileSync(path.join(dir, 'specs/approvals/orders.json'), 'utf8'));
    assert.deepEqual(Object.keys(scenarios), ['UI-1', 'UI-4']);
    assert.match(agentic(dir, ['migrate', '--write']).stdout, /every spec is in the current format/);
    assert.equal(readFileSync(path.join(dir, SPEC), 'utf8'), text);
  });
});

describe('agentic gate: how it reports', () => {
  test('it warns by default, and --strict fails', () => {
    const dir = suite();
    change(dir, TEST, '.toHaveText(ORDER.total)', '.toBeVisible()');
    assert.equal(agentic(dir, ['gate', '--base', 'HEAD']).status, 0);
    assert.equal(agentic(dir, ['gate', '--base', 'HEAD', '--strict']).status, 1);
  });
  test('only changes since the branch left its base count', () => {
    const dir = suite();
    git(dir, 'branch', 'base');
    change(dir, PAGE, 'toHaveCount(2)', 'toBeVisible()');
    git(dir, 'commit', '-qam', 'weaker');
    const run = agentic(dir, ['gate', '--base', 'base']);
    assert.match(run.stdout, /1 weaker, 0 to review/);
  });
  test('an unknown base is an error, not a clean result', () => {
    for (const base of ['no-such-ref', '--output=x']) {
      const run = agentic(suite(), ['gate', `--base=${base}`]);
      assert.equal(run.status, 2);
      assert.match(run.stderr, /fetch-depth/);
    }
  });
  test('GitHub annotations cannot be forged from a test title', () => {
    const dir = suite();
    const summary = path.join(dir, '.agentic-summary.md');
    put(dir, 'tests/features/orders/x.spec.ts', "test('a | <b> %0A::error::x', async () => {});\n");
    const run = agentic(dir, ['gate', '--base', 'HEAD'], { GITHUB_ACTIONS: 'true', GITHUB_STEP_SUMMARY: summary });
    assert.match(
      run.stdout,
      /^::warning file=tests\/features\/orders\/x\.spec\.ts,line=1,title=no-assertion::.*%250A/m,
    );
    assert.match(readFileSync(summary, 'utf8'), /a \\\| &lt;b>/);
  });
});

describe('agentic prove', () => {
  const TITLE = 'shopper should see the total';
  const result = (status, extra = {}) => ({ status, results: [extra] });
  const failed = (step, message) =>
    result('unexpected', { error: { message }, steps: [{ title: step, error: { message } }] });
  const ASSERTION = 'Error: \u001b[2mexpect(\u001b[22mlocator).toHaveText(expected) failed';

  /** Puts a stand-in for `npx playwright` on PATH that writes the given results. */
  function prove(dir, mode, tests, { title = TITLE, env = {} } = {}) {
    put(dir, 'bin/report.json', JSON.stringify({ suites: [{ specs: [{ title, tests }] }] }));
    put(
      dir,
      'bin/npx',
      `#!/bin/sh\nprintf '%s\\n' "$@" > "${dir}/bin/args"\ncp "${dir}/bin/report.json" "$PLAYWRIGHT_JSON_OUTPUT_NAME"\n`,
    );
    chmodSync(path.join(dir, 'bin/npx'), 0o755);
    return agentic(dir, ['prove', 'orders', TITLE, mode], {
      PATH: `${path.join(dir, 'bin')}${path.delimiter}${process.env.PATH}`,
      ...env,
    });
  }
  const red = dir => prove(dir, '--red', [failed('Then the total is shown', ASSERTION)]);
  const green = dir => prove(dir, '--green', [result('expected'), result('expected')]);
  const breakIt = dir => change(dir, TEST, 'toHaveText(ORDER.total)', "toHaveText('wrong')");
  const repair = dir => change(dir, TEST, "toHaveText('wrong')", 'toHaveText(ORDER.total)');

  test('a red run, a repair and a green run are proof', () => {
    const dir = suite();
    breakIt(dir);
    assert.match(red(dir).stdout, /^RED: .*\n {2}failed in "Then the total is shown"/);
    repair(dir);
    change(dir, TEST, "await orderPage.expectCurrency('EUR');", "await orderPage.expectCurrency('GBP');");
    const run = green(dir);
    assert.equal(run.status, 0, run.stdout);
    assert.deepEqual(rules(findings(dir, '--evidence')), ['review:expected-value-changed']);
    const args = readFileSync(path.join(dir, 'bin/args'), 'utf8').split('\n');
    assert.ok(args.includes('--retries=0') && args.includes('--repeat-each=2') && args.includes('--project=chromium'));
  });
  test('a scenario held by an application defect is proven after a deliberate red run', () => {
    const dir = suite();
    agentic(dir, ['hold', 'orders', 'UI-1', '--reason', 'the total is empty']);
    red(dir); // The application's defect, with the test as it is.
    assert.equal(green(dir).status, 1);
    breakIt(dir);
    red(dir);
    repair(dir);
    const run = green(dir);
    assert.equal(run.status, 0, run.stdout);
    assert.match(run.stdout, /still held; run agentic release orders UI-1/);
  });
  test('editing the test after its green run makes the evidence stale', () => {
    const dir = suite();
    breakIt(dir);
    red(dir);
    repair(dir);
    green(dir);
    change(dir, TEST, "await orderPage.expectCurrency('EUR');", "await orderPage.expectCurrency('GBP');");
    assert.match(findings(dir, '--evidence')[0].message, /changed after its green run/);
  });
  test('a changed test with no evidence is not proven', () => {
    const dir = suite();
    change(dir, TEST, "'EUR'", "'GBP'");
    assert.ok(rules(findings(dir, '--evidence')).includes('weaker:not-proven'));
  });

  const refused = (name, run, why) =>
    test(name, () => {
      const outcome = run(suite());
      assert.equal(outcome.status, 1, outcome.stderr);
      assert.match(outcome.stdout, why);
    });
  refused('a red run that passed', dir => prove(dir, '--red', [result('expected')]), /does not notice/);
  refused(
    'a red run that timed out',
    dir => prove(dir, '--red', [failed('Then the total is shown', 'Test timeout of 30000ms exceeded.')]),
    /not on an assertion/,
  );
  refused(
    'a red run that failed in another step',
    dir => prove(dir, '--red', [failed('When a shopper opens the order', ASSERTION)]),
    /not one of the scenario's expected results/,
  );
  refused(
    'a green run with one failure',
    dir => prove(dir, '--green', [result('expected'), result('unexpected')]),
    /1 of 2/,
  );
  refused('a green run with too few repeats', dir => prove(dir, '--green', [result('expected')]), /2 needed/);
  refused('a green run with no red run', green, /no red run/);
  refused(
    'the same code failing and then passing',
    dir => {
      red(dir);
      return green(dir);
    },
    /same code failed and then passed.*break the assertion on purpose/,
  );
  refused(
    'a green run on corrupted data',
    dir => prove(dir, '--green', [result('expected'), result('expected')], { env: { PW_MUTANT: 'order:empty' } }),
    /PW_MUTANT/,
  );
  test('a test that did not run is an error', () => {
    const run = prove(suite(), '--green', [], { title: 'another test' });
    assert.equal(run.status, 2);
    assert.match(run.stderr, /did not run/);
  });
});

describe('reading test code', () => {
  const HELPER = '(?:expect|assert|verify)[A-Z]\\w*';
  const texts = source => findAssertions(scan(source), HELPER).map(item => item.text);

  test('brackets in strings, templates, comments and patterns do not confuse it', () => {
    const source = [
      "test('a) {', async () => {",
      '  const a = `x ${fn({ b: `)` })} )`; // )',
      '  /* ( */ const r = /[/)]\\)/.test(a);',
      '  if (x) return /\\(/;',
      "  await expect(page.getByText(')')).not.toHaveText('(');",
      '});',
      "test('b', async () => {});",
    ].join('\n');
    const tests = findTests(scan(source));
    assert.deepEqual(
      tests.map(item => [item.title, item.line]),
      [
        ['a) {', 1],
        ['b', 7],
      ],
    );
    assert.deepEqual(texts(source), ["expect(page.getByText(')')).not.toHaveText('(')"]);
  });
  test('soft, polled and helper assertions count; declarations do not', () => {
    const source = `
      async expectTotal(value: string): Promise<{ ok: boolean }> { await expect.soft(a).toBe(value); }
      function verifyAll() { return expect.poll(() => read()).toEqual({ a: 1, }); }
      await order.expectTotal('1');`;
    assert.deepEqual(texts(source), [
      'expect(a).toBe(value)',
      'expect(() => read()).toEqual({a: 1})',
      "order.expectTotal('1')",
    ]);
  });
  test('a function ends at its own brace', () => {
    const source = 'class A {\n  a(): Promise<void> {\n    x;\n  }\n  b(): Promise<{ c: 1 }> {\n    y;\n  }\n}';
    const ends = findFunctions(scan(source)).map(fn => [fn.name, source.slice(0, fn.end).split('\n').length]);
    assert.deepEqual(ends, [
      ['a', 4],
      ['b', 7],
    ]);
  });
  test('a conditional skip inside a test is not a test', () =>
    assert.equal(findTests(scan("test('a', async () => { test.skip(!on, 'why'); });")).length, 1));
});

describe('agentic classify and measure', () => {
  const TITLE = 'shopper should see the total';
  const attempt = (status, message) => ({ status, ...(message ? { error: { message } } : {}) });
  const item = (...results) => ({
    projectName: 'chromium',
    status: results.at(-1).status === 'passed' ? (results.length > 1 ? 'flaky' : 'expected') : 'unexpected',
    results,
  });
  const report = (specs, errors = []) => ({
    errors,
    suites: [{ file: TEST, specs: Object.entries(specs).map(([title, tests]) => ({ title, line: 3, tests })) }],
  });
  const WRONG = 'Error: expect(locator).toHaveText(expected) failed\n\nLocator: getByTestId("total")\nReceived: 1';

  function classify(json) {
    const dir = suite();
    put(dir, 'run.json', JSON.stringify(json));
    const run = agentic(dir, ['classify', 'run.json', '--json']);
    assert.equal(run.status, 0, run.stderr);
    return JSON.parse(run.stdout);
  }
  const hint = (...attempts) => classify(report({ a: [item(...attempts)] })).groups.map(group => group.hint);

  test('a refused connection is the environment', () =>
    assert.deepEqual(
      hint(attempt('failed', 'Error: page.goto: net::ERR_CONNECTION_REFUSED at http://localhost:3000/')),
      ['environment'],
    ));
  test('a rate limit is the environment', () =>
    assert.deepEqual(hint(attempt('failed', 'Error: API answered with status 429')), ['environment']));
  test('a 429 in the product data is not a rate limit', () =>
    assert.deepEqual(hint(attempt('failed', 'Error: expect(a).toHaveText(b)\nExpected: "429 EUR"')), [null]));
  test('a server error is left to a reader: it can be the product', () =>
    assert.deepEqual(hint(attempt('failed', 'Error: API answered with status 500')), [null]));
  test('a failed assertion is unresolved', () => assert.deepEqual(hint(attempt('failed', WRONG)), [null]));
  test('a failure that passed on retry is intermittent', () =>
    assert.deepEqual(hint(attempt('failed', WRONG), attempt('passed')), ['intermittent']));
  test('repeats of one test are counted together', () => {
    const { groups } = classify(report({ a: [item(attempt('failed', WRONG)), item(attempt('passed'))] }));
    assert.equal(groups[0].hint, 'intermittent');
    assert.deepEqual([groups[0].tests[0].failed, groups[0].tests[0].attempts], [1, 2]);
  });
  test('failures with one cause share a group, whatever their timings', () => {
    const late = ms => [item(attempt('timedOut', `Timeout ${ms}ms exceeded.\n  - waiting for getByRole('list')`))];
    const { groups, failures } = classify(report({ a: late(5000), b: late(250), c: [item(attempt('failed', WRONG))] }));
    assert.equal(failures, 3);
    assert.deepEqual(
      groups.map(group => group.tests.length),
      [2, 1],
    );
  });
  test('a run that never started does not read as green', () => {
    const result = classify(report({}, [{ message: 'Error: Timed out waiting 60000ms from config.webServer.' }]));
    assert.match(result.errors[0], /webServer/);
  });
  test('a path outside the repository or a file that is no report is refused', () => {
    const dir = suite();
    put(dir, 'x.json', '{}');
    for (const file of ['../x.json', path.join(dir, 'x.json'), 'x.json', 'missing.json']) {
      assert.equal(agentic(dir, ['classify', file]).status, 2, file);
    }
  });

  function measure(tests, ...args) {
    const dir = suite();
    put(dir, 'bin/report.json', JSON.stringify(report({ [TITLE]: tests })));
    put(
      dir,
      'bin/npx',
      `#!/bin/sh\nprintf '%s\\n' "$@" > "${dir}/bin/args"\ncp "${dir}/bin/report.json" "$PLAYWRIGHT_JSON_OUTPUT_NAME"\n`,
    );
    chmodSync(path.join(dir, 'bin/npx'), 0o755);
    const run = agentic(dir, ['measure', 'orders', 'UI-1', ...args], {
      PATH: `${path.join(dir, 'bin')}${path.delimiter}${process.env.PATH}`,
    });
    return { ...run, args: () => readFileSync(path.join(dir, 'bin/args'), 'utf8').split('\n') };
  }
  test('measure reports the failure rate and exits 1', () => {
    const fail = item(attempt('failed', WRONG));
    const pass = item(attempt('passed'));
    const run = measure([fail, pass, pass, pass], '--repeat', '4', '--workers', '2');
    assert.equal(run.status, 1);
    assert.match(run.stdout, /^1 of 4 runs failed \(25%, 2 workers\): shopper should see the total/);
    assert.match(run.stdout, /intermittent/);
    const args = run.args();
    assert.ok(args.includes('--repeat-each=4') && args.includes('--workers=2') && args.includes('--retries=0'));
  });
  test('the scenario id picks the config, whatever the file is called', () => {
    const config = { playwright: { uiConfig: 'ui.config.ts', apiConfig: 'api.config.ts' } };
    for (const [id, expected] of [
      ['UI-1', 'ui.config.ts'],
      ['API-1', 'api.config.ts'],
    ]) {
      const dir = suite(config);
      put(dir, SPEC, SPEC_TEXT.replaceAll('UI-1 ', `${id} `));
      put(dir, 'bin/npx', `#!/bin/sh\nprintf '%s\\n' "$@" > "${dir}/bin/args"\n`);
      chmodSync(path.join(dir, 'bin/npx'), 0o755);
      agentic(dir, ['measure', 'orders', id], { PATH: `${path.join(dir, 'bin')}${path.delimiter}${process.env.PATH}` });
      assert.ok(readFileSync(path.join(dir, 'bin/args'), 'utf8').split('\n').includes(expected), id);
    }
  });
  test('a title from a report finds the test with placeholders, and measures only that title', () => {
    const dir = suite();
    put(
      dir,
      TEST,
      `${TEST_TEXT}\nfor (const { name, path } of LINKS) {\n  test(\`shopper should open \${path} by selecting "\${name}"\`, async ({ page }) => {\n    await expect(page).toHaveURL(path);\n  });\n}\n`,
    );
    const title = 'shopper should open /shop by selecting "Shop"';
    const passed = [item(attempt('passed'))];
    put(
      dir,
      'bin/report.json',
      JSON.stringify(report({ [title]: passed, 'shopper should open /a by selecting "A"': passed })),
    );
    put(
      dir,
      'bin/npx',
      `#!/bin/sh\nprintf '%s\\n' "$@" > "${dir}/bin/args"\ncp "${dir}/bin/report.json" "$PLAYWRIGHT_JSON_OUTPUT_NAME"\n`,
    );
    chmodSync(path.join(dir, 'bin/npx'), 0o755);
    const env = { PATH: `${path.join(dir, 'bin')}${path.delimiter}${process.env.PATH}` };
    const run = agentic(dir, ['measure', 'orders', title, '--repeat', '1'], env);
    assert.equal(run.status, 0, run.stderr);
    assert.match(run.stdout, /^0 of 1 run failed .*: shopper should open \/shop by selecting "Shop"/);
    assert.ok(readFileSync(path.join(dir, 'bin/args'), 'utf8').includes('/shop by selecting "Shop"'));
    assert.equal(agentic(dir, ['measure', 'orders', 'shopper should close /shop'], env).status, 2);
  });
  test('measure exits 0 when every run passed', () => {
    const run = measure([item(attempt('passed'))]);
    assert.equal(run.status, 0);
    assert.match(run.stdout, /^0 of 1 run failed/);
  });
  test('measure refuses a repeat count that is not a sane number', () => {
    for (const repeat of ['0', 'x', '5000']) assert.equal(measure([], '--repeat', repeat).status, 2, repeat);
  });
});

describe('agentic hold and release', () => {
  const COVERAGE = 'specs/coverage.json';
  const row = (dir, id) =>
    JSON.parse(agentic(dir, ['status', 'orders', '--json']).stdout).features[0].scenarios.find(item => item.id === id);
  const coverage = dir => {
    spawnSync(process.execPath, [path.join(path.dirname(BIN), 'spec-check.mjs'), '--coverage', COVERAGE], { cwd: dir });
    return JSON.parse(readFileSync(path.join(dir, COVERAGE), 'utf8')).features[0];
  };
  const stateOf = (feature, title) =>
    feature.requirements.flatMap(item => item.scenarios).find(item => item.title === title).state;

  test('a held scenario with a test is not implemented or tested, and keeps its approval', () => {
    const dir = suite();
    assert.equal(stateOf(coverage(dir), 'shopper should see the total'), 'tested');
    const run = agentic(dir, ['hold', 'orders', 'UI-1', '--reason', 'the total is\n empty (#9)']);
    assert.equal(run.status, 0, run.stderr);
    const held = row(dir, 'UI-1');
    assert.deepEqual([held.set, held.reason, held.approval], ['held', 'the total is empty (#9)', 'approved']);
    assert.ok(held.test);
    const feature = coverage(dir);
    assert.equal(stateOf(feature, 'shopper should see the total'), 'held');
    assert.ok(feature.gaps.some(gap => gap.kind === 'scenario-held' && gap.title === 'shopper should see the total'));
    assert.match(agentic(dir, ['status', 'orders']).stdout, /held: 1\n {4}- UI-1 .*the total is empty \(#9\)/);
    assert.deepEqual(findings(dir), []);
  });
  test('a second hold replaces the reason, and release restores the spec exactly', () => {
    const dir = suite();
    for (const why of ['first', 'second']) agentic(dir, ['hold', 'orders', 'UI-4', '--reason', why]);
    const text = readFileSync(path.join(dir, SPEC), 'utf8');
    assert.equal(text.match(/Status: held/g).length, 1);
    assert.match(text, /- Status: held · second/);
    assert.equal(agentic(dir, ['approve', 'orders', 'UI-4']).status, 2);
    assert.equal(agentic(dir, ['release', 'orders', 'UI-4']).status, 0);
    assert.equal(readFileSync(path.join(dir, SPEC), 'utf8'), SPEC_TEXT);
    assert.equal(row(dir, 'UI-4').set, 'approved');
  });
  test('release says when the workflow ledger still mentions the scenario', () => {
    const dir = suite();
    for (const note of [false, true]) {
      agentic(dir, ['hold', 'orders', 'UI-4', '--reason', 'why']);
      if (note) put(dir, '.agentic/state.md', '- held: `UI-4 · shopper should cancel`\n');
      assert.equal(/still mentions it/.test(agentic(dir, ['release', 'orders', 'UI-4']).stdout), note);
    }
  });
  test('only the named block is edited', () => {
    const dir = suite();
    assert.equal(agentic(dir, ['hold', 'orders', 'UI-8', '--reason', 'why']).status, 0);
    const text = readFileSync(path.join(dir, SPEC), 'utf8');
    assert.equal(
      text,
      SPEC_TEXT.replace('rate the order\n\n- Covers: #1\n', m => `${m}- Status: held · why\n`),
    );
  });
  test('no reason, another status, and a release without a hold are refused', () => {
    const dir = suite();
    for (const args of [
      ['hold', 'orders', 'UI-1'],
      ['hold', 'orders', 'UI-1', '--reason', ' '],
      ['hold', 'orders', 'UI-6', '--reason', 'why'],
      ['release', 'orders', 'UI-1'],
    ])
      assert.equal(agentic(dir, args).status, 2, args.join(' '));
    assert.equal(readFileSync(path.join(dir, SPEC), 'utf8'), SPEC_TEXT);
  });
});

describe('a suite with its own test file names', () => {
  const named = { specCheck: { testFile: '\\.(web|service)\\.ts$' } };
  const WEB = TEST.replace(/\.spec\.ts$/, '.web.ts');
  function own(config) {
    const dir = suite(config);
    rmSync(path.join(dir, TEST));
    put(dir, WEB, TEST_TEXT);
    git(dir, 'add', '-A');
    git(dir, 'commit', '-qm', 'own names');
    return dir;
  }
  const found = dir =>
    JSON.parse(agentic(dir, ['status', 'orders', '--json']).stdout)
      .features.flatMap(item => item.scenarios)
      .map(item => item.test);

  test('status finds the tests only when specCheck.testFile names them', () => {
    assert.ok(found(own(named)).some(at => at?.startsWith(WEB)));
    assert.ok(found(own({})).every(at => at === null));
  });
  test('the gate reads the file as a test, not as test data', () => {
    const dir = own(named);
    put(dir, WEB, TEST_TEXT.replace("test('", "test.skip('"));
    assert.ok(findings(dir).some(item => item.level === 'weaker' && item.file === WEB));
  });
  test('a bad pattern stops the tool', () => {
    const dir = own(named);
    put(dir, 'agentic.config.json', JSON.stringify({ specCheck: { testFile: '(' } }));
    const run = agentic(dir, ['status']);
    assert.equal(run.status, 2);
    assert.match(run.stderr, /specCheck\.testFile/);
  });
});

describe('a suite with one folder per feature', () => {
  const paths = { featureSpecs: 'specs', specFile: '{feature}/plan.md' };
  const PLAN = 'specs/orders/plan.md';
  function folders() {
    const dir = suite();
    rmSync(path.join(dir, SPEC));
    put(dir, PLAN, SPEC_TEXT);
    put(dir, 'specs/orders/tasks.md', '# Not a feature spec');
    put(dir, 'agentic.config.json', JSON.stringify({ paths, project: { repeatEach: 2 } }));
    put(dir, TEST, TEST_TEXT.replace(`// spec: ${SPEC}`, `// spec: ${PLAN}`));
    git(dir, 'add', '-A');
    git(dir, 'commit', '-qm', 'folders');
    return dir;
  }
  test('status finds each feature, and no other file in its folder', () => {
    const { features } = JSON.parse(agentic(folders(), ['status', '--json']).stdout);
    assert.deepEqual(
      features.map(item => [item.feature, item.spec]),
      [['orders', PLAN]],
    );
  });
  test('the gate still sees an approved scenario change', () => {
    const dir = folders();
    put(dir, PLAN, SPEC_TEXT.replace('- Oracle: the seeded order.', '- Oracle: whatever the page shows.'));
    assert.ok(findings(dir).some(item => item.level === 'weaker' && item.file === PLAN));
  });
  test('one fixed file for every feature is refused', () => {
    const dir = folders();
    put(dir, 'agentic.config.json', JSON.stringify({ paths: { specFile: 'spec.md' } }));
    assert.match(agentic(dir, ['status']).stderr, /paths\.specFile must name \{feature\}/);
  });
});
