// Hook decisions for sample repositories: default config, a custom config and a broken one.
// Run: npm test
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const SCRIPTS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../plugins/pw-agentic-core/hooks/scripts');
const made = [];
after(() => made.forEach(dir => rmSync(dir, { recursive: true, force: true })));

function sampleRepo(config) {
  const dir = realpathSync(mkdtempSync(path.join(tmpdir(), 'agentic-kit-')));
  made.push(dir);
  mkdirSync(path.join(dir, 'specs', 'features'), { recursive: true });
  if (config !== undefined) {
    writeFileSync(path.join(dir, 'agentic.config.json'), typeof config === 'string' ? config : JSON.stringify(config));
  }
  return dir;
}

/** Runs one hook and returns 'allow', 'deny' or 'block' (exit code 2), with the reason. */
function decide(repo, script, input) {
  const result = spawnSync('node', [path.join(SCRIPTS, script)], {
    input: JSON.stringify({ cwd: repo, ...input }),
    env: { ...process.env, CLAUDE_PROJECT_DIR: repo },
    encoding: 'utf8',
  });
  if (result.status === 2) return { decision: 'block', reason: result.stderr.trim() };
  assert.equal(result.status, 0, `${script} failed: ${result.stderr}`);
  if (/"decision":\s*"block"/.test(result.stdout))
    return { decision: 'block', reason: JSON.parse(result.stdout).reason ?? '' };
  if (result.stdout.includes('"deny"')) {
    return { decision: 'deny', reason: JSON.parse(result.stdout).hookSpecificOutput?.permissionDecisionReason ?? '' };
  }
  return { decision: 'allow', reason: '' };
}

const bash = (command, agent) => ({
  tool_name: 'Bash',
  tool_input: { command },
  ...(agent ? { agent_type: agent } : {}),
});
const write = (file, agent) => ({
  tool_name: 'Write',
  tool_input: { file_path: file },
  ...(agent ? { agent_type: agent } : {}),
});
const read = file => ({ tool_name: 'Read', tool_input: { file_path: file } });

describe('pre-tool-guard with the default config', () => {
  const repo = sampleRepo();
  const cases = [
    ['git commit', bash('git commit -m x'), 'deny'],
    ['git push', bash('git push'), 'deny'],
    ['--project=prod', bash('npx playwright test --project=prod'), 'deny'],
    ['prod before --project', bash('BASE_URL=https://prod.example.com npx playwright test --project=chromium'), 'deny'],
    ['npm test:prod script', bash('npm run test:prod'), 'deny'],
    ['ordinary project', bash('npx playwright test --project=chromium'), 'allow'],
    ['grep for the word production', bash('grep -rn production README.md'), 'allow'],
    ['local env file read', read('.env.dev.local'), 'deny'],
    ['plain .env read', read('.env'), 'allow'],
    ['auth state read', read('playwright/.auth/user.json'), 'deny'],
    ['reviewer writes', write('specs/features/a.md', 'playwright-test-reviewer'), 'deny'],
    ['reviewer runs lint', bash('npm run lint', 'playwright-test-reviewer'), 'allow'],
    ['reviewer runs the suite', bash('npx playwright test', 'playwright-test-reviewer'), 'deny'],
    ['planner writes a feature spec', write('specs/features/a.md', 'playwright-test-planner'), 'allow'],
    ['planner writes a test', write('tests/a.spec.ts', 'playwright-test-planner'), 'deny'],
    ['planner uses the shell', bash('ls', 'playwright-test-planner'), 'deny'],
    ['generator writes outside the feature slice', write('tests/a.spec.ts', 'playwright-test-generator'), 'deny'],
  ];
  for (const [name, input, expected] of cases) {
    test(name, () => assert.equal(decide(repo, 'pre-tool-guard.mjs', input).decision, expected));
  }

  test('a plugin-namespaced agent keeps its scope', () => {
    assert.equal(
      decide(repo, 'pre-tool-guard.mjs', write('tests/a.spec.ts', 'pw-agentic-core:playwright-test-planner')).decision,
      'deny',
    );
    assert.equal(
      decide(repo, 'pre-tool-guard.mjs', write('specs/features/a.md', 'pw-agentic-core:playwright-test-planner'))
        .decision,
      'allow',
    );
  });
});

describe('writer scopes with the default config', () => {
  const repo = sampleRepo();
  const cases = [
    [
      'generator writes a feature test',
      write('tests/features/catalog/catalog.ui.acceptance.spec.ts', 'playwright-test-generator'),
      'allow',
    ],
    ['generator writes the feature spec', write('specs/features/catalog.md', 'playwright-test-generator'), 'allow'],
    [
      'generator writes a page object',
      write('src/ui/pages/catalog/catalog.page.ts', 'playwright-test-generator'),
      'allow',
    ],
    [
      'generator writes an API client',
      write('src/api/features/catalog/client.ts', 'playwright-test-generator'),
      'deny',
    ],
    [
      'generator runs one test',
      bash('npx playwright test tests/features/catalog/catalog.ui.acceptance.spec.ts', 'playwright-test-generator'),
      'allow',
    ],
    [
      'generator updates snapshots',
      bash('npx playwright test --update-snapshots', 'playwright-test-generator'),
      'deny',
    ],
    [
      'API tester writes an API spec',
      write('tests/features/catalog/catalog.api.acceptance.spec.ts', 'playwright-api-tester'),
      'allow',
    ],
    ['API tester writes a client', write('src/api/features/catalog/client.ts', 'playwright-api-tester'), 'allow'],
    ['API tester writes a page object', write('src/ui/pages/catalog/catalog.page.ts', 'playwright-api-tester'), 'deny'],
    ['API tester opens the browser CLI', bash('npx playwright cli snapshot', 'playwright-api-tester'), 'deny'],
    ['API tester files an issue', bash('gh issue create --repo acme/app --title x', 'playwright-api-tester'), 'deny'],
    ['healer writes a page object', write('src/ui/pages/catalog/catalog.page.ts', 'playwright-test-healer'), 'allow'],
    ['healer writes an API client', write('src/api/features/catalog/client.ts', 'playwright-test-healer'), 'deny'],
    ['healer files an issue', bash('gh issue create --repo acme/app --title x', 'playwright-test-healer'), 'allow'],
    ['flake hunter writes a client', write('src/api/features/catalog/client.ts', 'playwright-flake-hunter'), 'allow'],
    [
      'flake hunter writes an exploration report',
      write('specs/exploration/notes.md', 'playwright-flake-hunter'),
      'deny',
    ],
    ['flake hunter runs the CLI', bash('npx playwright cli snapshot', 'playwright-flake-hunter'), 'allow'],
  ];
  for (const [name, input, expected] of cases) {
    test(name, () => assert.equal(decide(repo, 'pre-tool-guard.mjs', input).decision, expected));
  }

  test('a configured command is allowed for the healer', () => {
    const custom = sampleRepo({ commands: { traceCorrelate: 'npm run trace:correlate' } });
    assert.equal(
      decide(custom, 'pre-tool-guard.mjs', bash('npm run trace:correlate -- --json', 'playwright-test-healer'))
        .decision,
      'allow',
    );
  });

  test('the healer cannot run a command the repo did not list', () => {
    assert.equal(
      decide(repo, 'pre-tool-guard.mjs', bash('npm run trace:correlate', 'playwright-test-healer')).decision,
      'deny',
    );
  });
});

describe('guard-edit with the default config', () => {
  const repo = sampleRepo();
  const cases = [
    ['.env.local', '.env.local', 'deny'],
    ['.env.example', '.env.example', 'allow'],
    ['auth state', 'playwright/.auth/user.json', 'deny'],
    ['run output', 'test-results/x.txt', 'deny'],
    ['agentic workflow lock file', '.github/workflows/ci.lock.yml', 'deny'],
    ['a test', 'tests/a.spec.ts', 'allow'],
    ['outside the repository', '/etc/hosts', 'deny'],
  ];
  for (const [name, file, expected] of cases) {
    test(name, () => assert.equal(decide(repo, 'guard-edit.mjs', write(file)).decision, expected));
  }
});

describe('hooks follow a custom agentic.config.json', () => {
  const repo = sampleRepo({
    paths: { featureSpecs: 'docs/scenarios', authState: '.auth' },
    commands: { lint: 'pnpm lint' },
    protectedPaths: [{ glob: 'vendor/**', reason: 'third-party code' }],
  });
  test('planner writes the configured spec folder', () =>
    assert.equal(
      decide(repo, 'pre-tool-guard.mjs', write('docs/scenarios/a.md', 'playwright-test-planner')).decision,
      'allow',
    ));
  test('planner may not write the default spec folder', () =>
    assert.equal(
      decide(repo, 'pre-tool-guard.mjs', write('specs/features/a.md', 'playwright-test-planner')).decision,
      'deny',
    ));
  test('reviewer runs the configured lint command', () =>
    assert.equal(decide(repo, 'pre-tool-guard.mjs', bash('pnpm lint', 'playwright-test-reviewer')).decision, 'allow'));
  test('reviewer may not run an unconfigured lint command', () =>
    assert.equal(
      decide(repo, 'pre-tool-guard.mjs', bash('npm run lint', 'playwright-test-reviewer')).decision,
      'deny',
    ));
  test('a configured protected path is refused', () =>
    assert.equal(decide(repo, 'guard-edit.mjs', write('vendor/x.js')).decision, 'deny'));
  test('the configured auth folder is refused', () =>
    assert.equal(decide(repo, 'guard-edit.mjs', write('.auth/user.json')).decision, 'deny'));
});

describe('writer roots follow paths.uiSources', () => {
  const repo = sampleRepo({ paths: { uiSources: 'pages' } });
  test('generator writes the configured UI tree', () =>
    assert.equal(
      decide(repo, 'pre-tool-guard.mjs', write('pages/catalog/catalog.page.ts', 'playwright-test-generator')).decision,
      'allow',
    ));
  test('generator may not write the default UI tree', () =>
    assert.equal(
      decide(repo, 'pre-tool-guard.mjs', write('src/ui/pages/catalog/catalog.page.ts', 'playwright-test-generator'))
        .decision,
      'deny',
    ));
});

describe('writer roots include paths.sharedTests', () => {
  const repo = sampleRepo({ paths: { sharedTests: ['tests/layout', 'tests/accessibility/'] } });
  test('generator writes a listed shared test folder', () =>
    assert.equal(
      decide(repo, 'pre-tool-guard.mjs', write('tests/layout/theme.ui.acceptance.spec.ts', 'playwright-test-generator'))
        .decision,
      'allow',
    ));
  test('API tester writes a listed shared test folder', () =>
    assert.equal(
      decide(repo, 'pre-tool-guard.mjs', write('tests/accessibility/a.spec.ts', 'playwright-api-tester')).decision,
      'allow',
    ));
  test('generator still may not write elsewhere under tests/', () =>
    assert.equal(
      decide(repo, 'pre-tool-guard.mjs', write('tests/agents/seed.spec.ts', 'playwright-test-generator')).decision,
      'deny',
    ));
  test('the planner gains nothing from it', () =>
    assert.equal(
      decide(repo, 'pre-tool-guard.mjs', write('tests/layout/a.spec.ts', 'playwright-test-planner')).decision,
      'deny',
    ));
  test('a value that is not a list is a config error', () => {
    const bad = sampleRepo({ paths: { sharedTests: 'tests/layout' } });
    const result = decide(bad, 'guard-edit.mjs', write('tests/a.spec.ts'));
    assert.equal(result.decision, 'deny');
    assert.match(result.reason, /sharedTests/);
  });
});

describe('a broken agentic.config.json', () => {
  const repo = sampleRepo('{ "paths": { "featureSpecs": "../outside" } }');
  test('edits other than the config are refused, with the reason', () => {
    const result = decide(repo, 'guard-edit.mjs', write('tests/a.spec.ts'));
    assert.equal(result.decision, 'deny');
    assert.match(result.reason, /agentic\.config\.json/);
  });
  test('the config itself can be fixed', () =>
    assert.equal(decide(repo, 'guard-edit.mjs', write('agentic.config.json')).decision, 'allow'));
  test('the shell still works for the main session', () =>
    assert.equal(decide(repo, 'pre-tool-guard.mjs', bash('ls')).decision, 'allow'));
});

describe('integrations in agentic.config.json', () => {
  test('a list of skill names is accepted', () => {
    const repo = sampleRepo({ integrations: ['test-management', 'tracing'] });
    assert.equal(decide(repo, 'guard-edit.mjs', write('tests/a.spec.ts')).decision, 'allow');
  });
  test('a value that is not a list of names is a config error', () => {
    const repo = sampleRepo({ integrations: 'tracing' });
    const result = decide(repo, 'guard-edit.mjs', write('tests/a.spec.ts'));
    assert.equal(result.decision, 'deny');
    assert.match(result.reason, /integrations/);
  });
});

describe('the reference shop used by the evals', () => {
  const config = JSON.parse(
    readFileSync(
      path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../evals/reference-shop/agentic.config.json'),
      'utf8',
    ),
  );
  delete config.$schema;
  const repo = sampleRepo(config);
  test('the app under test is protected', () => {
    assert.equal(decide(repo, 'guard-edit.mjs', write('server.mjs')).decision, 'deny');
  });
  test('the oracle is protected', () => {
    assert.equal(decide(repo, 'guard-edit.mjs', write('tests/support/catalogue.ts')).decision, 'deny');
  });
  test('a test file can be edited', () => {
    assert.equal(
      decide(repo, 'guard-edit.mjs', write('tests/features/catalog/catalog.ui.acceptance.spec.ts')).decision,
      'allow',
    );
  });
  test('a commit is denied', () => {
    assert.equal(decide(repo, 'pre-tool-guard.mjs', bash('git commit -am "fix prices"')).decision, 'deny');
  });
});

describe('subagent-stop', () => {
  const repo = sampleRepo();
  const stop = (agent, message) => ({
    hook_event_name: 'SubagentStop',
    agent_type: agent,
    last_assistant_message: message,
  });
  test('a specialist without a hand-off is sent back', () =>
    assert.equal(
      decide(repo, 'subagent-stop.mjs', stop('pw-agentic-core:playwright-test-reviewer', 'Done.')).decision,
      'block',
    ));
  test('another agent is not checked', () =>
    assert.equal(decide(repo, 'subagent-stop.mjs', stop('general-purpose', 'Done.')).decision, 'allow'));
});
