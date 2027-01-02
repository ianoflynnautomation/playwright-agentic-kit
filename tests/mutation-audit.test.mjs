// The mutation audit's verdicts, with a stand-in for `npx playwright test`.
// Run: npm test
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { sampleRepo } from './support/hook-runner.mjs';

const AUDIT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../packages/agentic-tools/bin/mutation-audit.mjs',
);

/** One test that notices a wrong `price`, ignores `name`, and never loads what `rotate:sku` changes. */
const FAKE_NPX = `#!/usr/bin/env node
const mutant = process.env.PW_MUTANT;
const applied = mutant === 'observe' || mutant.endsWith(':sku') ? 0 : 1;
const observed = mutant === 'observe' ? { products: ['name', 'price', 'sku'] } : {};
const status = process.env.RED_BASELINE || mutant.endsWith(':price') ? 'unexpected' : 'expected';
const annotations = [{ type: 'mutation', description: JSON.stringify({ applied, observed }) }];
const error = { message: '\\u001b[31mError: expect(locator).toHaveText(expected)\\u001b[39m\\n\\nExpected: "12.50"' };
const results = status === 'unexpected' ? [{ error }] : [];
const specs = [{ title: 'shopper should see the price', tests: [{ status, annotations, results }] }];
// A scenario the application is known to get wrong: always red.
if (process.env.WITH_HELD) {
  specs.push({ title: 'shopper should see the refund', tests: [{ status: 'unexpected', annotations, results: [{ error }] }] });
}
require('node:fs').writeFileSync(process.env.PLAYWRIGHT_JSON_OUTPUT_NAME, JSON.stringify({ suites: [{ specs }] }));
`;

const HELD_SPEC = `# Catalog

## Planned

#### UI-2 · shopper should see the refund

- Covers: #9
- Status: held · #12 refund shows the order total
- Oracle: seeded refund of 12.50
`;

function audit(args, env = {}, spec = null) {
  const repo = sampleRepo();
  if (spec) writeFileSync(path.join(repo, 'specs', 'features', 'catalog.md'), spec);
  mkdirSync(path.join(repo, 'bin'));
  writeFileSync(path.join(repo, 'bin', 'npx'), FAKE_NPX);
  chmodSync(path.join(repo, 'bin', 'npx'), 0o755);
  const run = spawnSync(process.execPath, [AUDIT, ...args], {
    cwd: repo,
    env: { ...process.env, APP_ENV: 'local', ...env, PATH: `${path.join(repo, 'bin')}:${process.env.PATH}` },
    encoding: 'utf8',
  });
  const report = () => {
    const dir = path.join(repo, 'playwright', '.cache', 'mutation');
    const file = readdirSync(dir).find(name => name.startsWith('catalog-') && name.endsWith('.json'));
    return JSON.parse(readFileSync(path.join(dir, file), 'utf8'));
  };
  return { ...run, report };
}

describe('mutation audit', () => {
  test('a mutant is killed, survives or changes nothing, and only the first two are scored', () => {
    const run = audit(['--feature', 'catalog', '--only', 'mangle']);
    assert.equal(run.status, 0, run.stderr);
    const { results, score } = run.report();
    assert.deepEqual(Object.fromEntries(results.map(r => [r.mutant, r.verdict])), {
      'products:mangle:name': 'survived',
      'products:mangle:price': 'killed',
      'products:mangle:sku': 'no-op',
    });
    assert.equal(score, '50%');
  });

  test('a kill records the first line of the error, without colour codes', () => {
    const run = audit(['--feature', 'catalog', '--only', 'mangle:price']);
    assert.equal(run.status, 0, run.stderr);
    const [result] = run.report().results;
    assert.deepEqual(result.kills, [
      { title: 'shopper should see the price', error: 'Error: expect(locator).toHaveText(expected)' },
    ]);
  });

  test('a held scenario is left out of the baseline and of every verdict', () => {
    const run = audit(['--feature', 'catalog', '--only', 'mangle'], { WITH_HELD: '1' }, HELD_SPEC);
    assert.equal(run.status, 0, run.stderr);
    const { held, results } = run.report();
    assert.deepEqual(held, ['shopper should see the refund']);
    assert.equal(results.find(r => r.mutant === 'products:mangle:name').verdict, 'survived');
  });

  test('a red test that is not held still stops the audit', () => {
    const run = audit(['--feature', 'catalog'], { WITH_HELD: '1' });
    assert.equal(run.status, 1);
    assert.match(run.stderr, /shopper should see the refund/);
  });

  test('a red baseline stops the audit', () => {
    const run = audit(['--feature', 'catalog'], { RED_BASELINE: '1' });
    assert.equal(run.status, 1);
    assert.match(run.stderr, /baseline must be green/);
  });

  test('an environment that is not allowed is refused', () => {
    const run = audit(['--feature', 'catalog'], { APP_ENV: 'staging' });
    assert.equal(run.status, 1);
    assert.match(run.stderr, /APP_ENV=staging/);
  });
});
