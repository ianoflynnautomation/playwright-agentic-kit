// spec-check coverage file: requirement, scenario, test, and gaps.
// Run: npm test
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { loadConfig } from '../plugins/pw-agentic-core/lib/agentic-config.mjs';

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

function repo(config) {
  const dir = realpathSync(mkdtempSync(path.join(tmpdir(), 'spec-check-')));
  made.push(dir);
  mkdirSync(path.join(dir, 'specs', 'features'), { recursive: true });
  mkdirSync(path.join(dir, 'tests', 'features', 'orders'), { recursive: true });
  mkdirSync(path.join(dir, 'tests', 'features', 'billing'), { recursive: true });
  writeFileSync(
    path.join(dir, 'agentic.config.json'),
    JSON.stringify({
      specCheck: { unclaimedTests: [], coverage: 'specs/coverage.json' },
      ...config,
    }),
  );
  writeFileSync(path.join(dir, 'specs', 'features', 'orders.md'), ORDERS_SPEC);
  writeFileSync(path.join(dir, 'specs', 'features', 'billing.md'), BILLING_SPEC);
  writeFileSync(path.join(dir, 'tests', 'features', 'orders', 'orders.ui.acceptance.spec.ts'), ORDERS_TEST);
  writeFileSync(path.join(dir, 'tests', 'features', 'billing', 'billing.api.acceptance.spec.ts'), BILLING_TEST);
  return migrated(dir);
}

function run(dir, args = []) {
  return spawnSync(process.execPath, [BIN, ...args], { cwd: dir, encoding: 'utf8' });
}

function readCoverage(dir, rel = 'specs/coverage.json') {
  return JSON.parse(readFileSync(path.join(dir, rel), 'utf8'));
}

const ORDERS_SPEC = `# Acceptance spec: Orders

**Slice**: \`tests/features/orders/\`

## Coverage

| Criterion | Owned by |
| --------- | -------- |
| \`#1\` | UI 1 |
| \`#2\` | not tested |
| \`#3\` | App repo |
| \`#4\` | Planned below |
| \`#5\` | UI 2 |
| \`#10\`–\`#12\` | not tested |

## Scenarios

### UI

1. visitor should see the order when opening orders · \`#1\`
2. visitor should download a receipt when the order is paid · \`#5\`

## Planned

#### visitor should see the order when opening orders

- Covers: \`#1\`
- Oracle: the seeded order.
- Steps:
  1. When a visitor opens orders
- Expected results:
  - Then the order is listed
- Why: a missing order hides the purchase.

#### visitor should see the total when the order has one line

- Covers: \`#4\`
- Oracle: the seeded order total.
- Steps:
  1. When a visitor opens orders
- Expected results:
  - Then the total is shown
- Why: a wrong total is a billing complaint.
- Status: approved

#### visitor should export the order when asked

- Covers: none
- Oracle: the export file name from the spec.
- Steps:
  1. When a visitor opens orders
- Expected results:
  - Then an export file is offered
- Why: a missing export blocks the accountant.
`;

const BILLING_SPEC = `# Acceptance spec: Billing

**Slice**: \`tests/features/billing/\`

## Coverage

| Criterion | Owned by |
| --------- | -------- |
| \`#1\` | UI 1 |

## Scenarios

1. client should receive the invoice when the order is billed · \`#1\`

## Planned

#### client should receive the invoice when the order is billed

- Covers: \`#1\`
- Oracle: the seeded invoice.
- Steps:
  1. When a client reads the invoice
- Expected results:
  - Then the invoice total is the seeded total
- Why: a missing invoice hides the charge.
`;

const ORDERS_TEST = `// spec: specs/features/orders.md
import { test } from '@playwright/test';

test('visitor should see the order when opening orders', async () => {
  await test.step('When a visitor opens orders', async () => {});
  await test.step('Then the order is listed', async () => {});
});

test('visitor should see a banner the spec does not name', async () => {
  await test.step('Then a banner is shown', async () => {});
});
`;

const BILLING_TEST = `// spec: specs/features/billing.md
import { test } from '@playwright/test';

test('client should receive the invoice when the order is billed', async () => {
  await test.step('When a client reads the invoice', async () => {});
  await test.step('Then the invoice total is the seeded total', async () => {});
});
`;

describe('coverage file', () => {
  test('maps requirements to scenarios and tests, and records gaps, even when the check fails', () => {
    const dir = repo();
    const result = run(dir);
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stdout, /spec title has no test: "visitor should download a receipt/);
    assert.match(result.stdout, /test has no spec title: "visitor should see a banner/);
    assert.doesNotMatch(result.stdout, /visitor should see the total when the order has one line/);
    const doc = readCoverage(dir);
    assert.equal(doc.version, 1);
    assert.deepEqual(
      doc.features.map(feature => feature.feature),
      ['billing', 'orders'],
    );
    const orders = doc.features.find(feature => feature.feature === 'orders');
    const byId = Object.fromEntries(orders.requirements.map(requirement => [requirement.id, requirement]));
    assert.equal(byId['#1'].scenarios[0].state, 'tested');
    assert.equal(byId['#1'].scenarios[0].test, 'tests/features/orders/orders.ui.acceptance.spec.ts');
    assert.equal(byId['#2'].scenarios.length, 0);
    assert.equal(byId['#2'].elsewhere, false);
    assert.equal(byId['#3'].elsewhere, true);
    assert.deepEqual(byId['#3'].scenarios, []);
    assert.equal(byId['#4'].scenarios[0].state, 'approved');
    assert.equal(byId['#4'].scenarios[0].test, null);
    assert.equal(byId['#5'].scenarios[0].state, 'numbered-without-test');
    assert.ok(byId['#10'] && byId['#11'] && byId['#12']);
    assert.equal(byId.none.scenarios[0].title, 'visitor should export the order when asked');
    assert.equal(byId.none.scenarios[0].state, 'planned');
    assert.ok(orders.gaps.some(gap => gap.kind === 'requirement-without-scenario' && gap.requirement === '#2'));
    assert.ok(orders.gaps.some(gap => gap.kind === 'requirement-without-scenario' && gap.requirement === '#11'));
    assert.ok(!orders.gaps.some(gap => gap.requirement === '#3'));
    assert.ok(
      orders.gaps.some(
        gap => gap.kind === 'scenario-without-test' && gap.state === 'approved' && gap.requirements.includes('#4'),
      ),
    );
    assert.ok(
      orders.gaps.some(
        gap =>
          gap.kind === 'scenario-without-test' &&
          gap.state === 'planned' &&
          gap.requirements.includes('none') &&
          gap.title === 'visitor should export the order when asked',
      ),
    );
    assert.ok(
      orders.gaps.some(
        gap =>
          gap.kind === 'test-without-scenario' && gap.title === 'visitor should see a banner the spec does not name',
      ),
    );
    const billing = doc.features.find(feature => feature.feature === 'billing');
    assert.equal(billing.requirements[0].scenarios[0].state, 'tested');
    assert.deepEqual(billing.gaps, []);
    const firstText = readFileSync(path.join(dir, 'specs', 'coverage.json'), 'utf8');
    const again = run(dir);
    assert.equal(again.status, 1);
    assert.equal(readFileSync(path.join(dir, 'specs', 'coverage.json'), 'utf8'), firstText);
  });

  test('--feature rewrites the whole map, so one feature does not drop the others', () => {
    const dir = repo();
    const result = run(dir, ['--feature', 'billing', 'tests/features/billing/billing.api.acceptance.spec.ts']);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /✓ billing/);
    assert.doesNotMatch(result.stdout, /orders\.md/);
    const doc = readCoverage(dir);
    assert.deepEqual(
      doc.features.map(feature => feature.feature),
      ['billing', 'orders'],
    );
    assert.ok(doc.features.find(feature => feature.feature === 'orders').gaps.length > 0);
  });

  test('--no-coverage writes nothing and --coverage overrides the config path', () => {
    const dir = repo();
    const skipped = run(dir, ['--no-coverage']);
    assert.equal(skipped.status, 1);
    assert.equal(existsSync(path.join(dir, 'specs', 'coverage.json')), false);
    const overridden = run(dir, ['--coverage', 'specs/map.json']);
    assert.equal(overridden.status, 1);
    assert.equal(existsSync(path.join(dir, 'specs', 'coverage.json')), false);
    assert.equal(readCoverage(dir, 'specs/map.json').version, 1);
  });

  test('the default writes nothing', () => {
    const dir = repo({ specCheck: { unclaimedTests: [] } });
    const result = run(dir, ['--feature', 'billing']);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.equal(existsSync(path.join(dir, 'specs', 'coverage.json')), false);
  });

  test('a coverage path outside the repository is refused', () => {
    const dir = repo();
    const flagged = run(dir, ['--coverage', '../secret.json']);
    assert.equal(flagged.status, 1);
    assert.match(flagged.stderr, /coverage path must stay inside the repository/);
    assert.throws(() => {
      writeFileSync(
        path.join(dir, 'agentic.config.json'),
        JSON.stringify({ specCheck: { coverage: '../secret.json' } }),
      );
      loadConfig(dir);
    }, /specCheck\.coverage/);
  });
});

describe('a repository that is only starting', () => {
  test('a missing specs folder is a message, not a crash', () => {
    const dir = realpathSync(mkdtempSync(path.join(tmpdir(), 'spec-check-')));
    made.push(dir);
    const result = run(dir);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /^spec:check: no specs\/features\/ folder/);
  });
  test('a folder per feature: the spec is checked and the header names it', () => {
    const dir = repo({
      paths: { featureSpecs: 'specs', specFile: '{feature}/spec.md' },
      specCheck: { unclaimedTests: ['tests/features/billing/', 'tests/features/orders/'] },
    });
    mkdirSync(path.join(dir, 'specs', 'orders'));
    writeFileSync(
      path.join(dir, 'specs', 'orders', 'spec.md'),
      readFileSync(path.join(dir, 'specs/features/orders.md')),
    );
    const result = run(dir, ['--feature', 'orders']);
    assert.match(result.stdout, /✗ specs\/orders\/spec\.md/);
    assert.match(result.stdout, /must start with `\/\/ spec: specs\/orders\/spec\.md`/);
  });
  test('an exempt test stays exempt in a slice that gets a spec, until it has a header', () => {
    const old = 'tests/features/orders/old.spec.ts';
    const dir = repo({ specCheck: { unclaimedTests: [old] } });
    const before = run(dir).stdout;
    writeFileSync(path.join(dir, old), "test('an old test', async () => {});\n");
    assert.equal(run(dir).stdout, before);
    writeFileSync(path.join(dir, old), "// spec: specs/features/orders.md\ntest('an old test', async () => {});\n");
    assert.match(run(dir).stdout, /an old test/);
  });
});
