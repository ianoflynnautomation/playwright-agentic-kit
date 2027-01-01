// spec-check settings that let a suite keep its own ids, actors and step style.
// Run: npm test
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const BIN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/agentic-tools/bin/spec-check.mjs');
const made = [];
after(() => made.forEach(dir => rmSync(dir, { recursive: true, force: true })));

/** The fixtures use the format before 3.0; this gives them ids and approval records. */
function migrated(dir) {
  const run = spawnSync(process.execPath, [path.join(path.dirname(BIN), 'agentic.mjs'), 'migrate', '--write'], {
    cwd: dir,
    encoding: 'utf8',
  });
  assert.equal(run.status, 0, run.stderr);
  return dir;
}

const SPEC = `# Acceptance spec: Cart

**Slice**: \`tests/features/cart/\`

## Coverage

| Criterion | Owned by |
| --------- | -------- |
| \`SHOP-12\` | UI 1 |
| \`SHOP-13\` | not tested |

## Scenarios

1. shopper should see the item in the cart after adding it · \`SHOP-12\`

## Planned

#### shopper should see the item in the cart after adding it

- Covers: \`SHOP-12\`
- Oracle: the seeded product.
- Steps:
  1. Given a shopper on the product page
  2. When they add the product to the cart
- Expected results:
  - Then the cart lists the product
  - And the shopper opens the cart
- Why: a lost item is a lost sale.
`;

// Arrange-act-assert style: the test's steps do not mirror the block's wording.
const TEST = `// spec: specs/features/cart.md
import { test } from '@playwright/test';

test('shopper should see the item in the cart after adding it', async () => {
  await test.step('arrange: open the product page', async () => {});
  await test.step('act: add to cart', async () => {});
  await test.step('assert: the cart lists the product', async () => {});
});
`;

function repo(specCheck = {}) {
  const dir = realpathSync(mkdtempSync(path.join(tmpdir(), 'spec-check-config-')));
  made.push(dir);
  mkdirSync(path.join(dir, 'specs', 'features'), { recursive: true });
  mkdirSync(path.join(dir, 'tests', 'features', 'cart'), { recursive: true });
  writeFileSync(
    path.join(dir, 'agentic.config.json'),
    JSON.stringify({ specCheck: { coverage: 'specs/coverage.json', ...specCheck } }),
  );
  writeFileSync(path.join(dir, 'specs', 'features', 'cart.md'), SPEC);
  writeFileSync(path.join(dir, 'tests', 'features', 'cart', 'cart.ui.acceptance.spec.ts'), TEST);
  return migrated(dir);
}

const run = dir => spawnSync(process.execPath, [BIN], { cwd: dir, encoding: 'utf8' });
const output = result => `${result.stdout}${result.stderr}`;

describe('specCheck.requirementId', () => {
  test('the default refuses an id that is not #142', () => {
    assert.match(output(run(repo())), /Covers must be requirement ids or none/);
  });
  test('a pattern accepts the suite ids and records them in the coverage file', () => {
    const dir = repo({ requirementId: '[A-Z][A-Z0-9]+-\\d+', stepAgreement: 'off', actors: [] });
    const result = run(dir);
    assert.equal(result.status, 0, output(result));
    const ids = JSON.parse(readFileSync(path.join(dir, 'specs/coverage.json'), 'utf8')).features[0].requirements.map(
      requirement => requirement.id,
    );
    assert.deepEqual(ids.sort(), ['SHOP-12', 'SHOP-13']);
  });
});

describe('specCheck.actors', () => {
  const id = { requirementId: '[A-Z][A-Z0-9]+-\\d+', stepAgreement: 'off' };
  test('the default actors do not flag another actor', () => {
    assert.doesNotMatch(output(run(repo(id))), /expected result is an action/);
  });
  test('a named actor flags its action in an expected result', () => {
    assert.match(output(run(repo({ ...id, actors: ['shopper'] }))), /expected result is an action/);
  });
});

describe('specCheck.stepAgreement', () => {
  const base = { requirementId: '[A-Z][A-Z0-9]+-\\d+', actors: [] };
  test('strict reports steps that differ from the test', () => {
    assert.match(output(run(repo(base))), /steps differ from/);
  });
  test('off checks titles only', () => {
    const result = run(repo({ ...base, stepAgreement: 'off' }));
    assert.equal(result.status, 0, output(result));
  });
  test('an unknown value is a config error', () => {
    const dir = repo(base);
    const specCheck = { ...base, stepAgreement: 'loose' };
    writeFileSync(path.join(dir, 'agentic.config.json'), JSON.stringify({ specCheck }));
    const result = run(dir);
    assert.notEqual(result.status, 0);
    assert.match(output(result), /stepAgreement/);
  });
});

describe('practices', () => {
  test('a skill name or null is accepted, anything else is a config error', () => {
    const dir = repo({ requirementId: '[A-Z][A-Z0-9]+-\\d+', actors: [], stepAgreement: 'off' });
    const config = JSON.parse(readFileSync(path.join(dir, 'agentic.config.json'), 'utf8'));
    writeFileSync(
      path.join(dir, 'agentic.config.json'),
      JSON.stringify({ ...config, practices: { scenarioStyle: 'team-bdd', specSource: null } }),
    );
    assert.equal(run(dir).status, 0);
    writeFileSync(
      path.join(dir, 'agentic.config.json'),
      JSON.stringify({ ...config, practices: { scenarioStyle: 3 } }),
    );
    assert.match(output(run(dir)), /practices\.scenarioStyle/);
  });
});

test('a suite whose tests are not under tests/ can name its slice', () => {
  const dir = realpathSync(mkdtempSync(path.join(tmpdir(), 'spec-check-config-')));
  made.push(dir);
  mkdirSync(path.join(dir, 'docs', 'specs'), { recursive: true });
  mkdirSync(path.join(dir, 'e2e', 'cart'), { recursive: true });
  const config = {
    paths: { featureSpecs: 'docs/specs', tests: 'e2e', featureTests: 'e2e' },
    specCheck: { stepAgreement: 'off', actors: [], requirementId: 'SHOP-\\d+' },
  };
  writeFileSync(path.join(dir, 'agentic.config.json'), JSON.stringify(config));
  writeFileSync(path.join(dir, 'docs', 'specs', 'cart.md'), SPEC.replace('tests/features/cart/', 'e2e/cart/'));
  writeFileSync(
    path.join(dir, 'e2e', 'cart', 'cart.ui.acceptance.spec.ts'),
    TEST.replace('specs/features/cart.md', 'docs/specs/cart.md'),
  );
  const result = run(migrated(dir));
  assert.equal(result.status, 0, output(result));
  assert.match(result.stdout, /match e2e\/cart\//);
});
