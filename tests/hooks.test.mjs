// Hook decisions for sample repositories: default config, a custom config and a broken one.
// Run: npm test
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { bash, decide, read, sampleRepo, write } from './support/hook-runner.mjs';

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
    ['generator writes the feature spec', write('specs/features/catalog.md', 'playwright-test-generator'), 'deny'],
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
    ['generator opens the browser CLI', bash('npx playwright cli snapshot', 'playwright-test-generator'), 'deny'],
    ['API tester files an issue', bash('gh issue create --repo acme/app --title x', 'playwright-api-tester'), 'deny'],
    [
      'investigator writes a page object',
      write('src/ui/pages/catalog/catalog.page.ts', 'playwright-test-investigator'),
      'deny',
    ],
    ['investigator writes a test', write('tests/features/catalog/a.spec.ts', 'playwright-test-investigator'), 'deny'],
    [
      'investigator writes the feature spec',
      write('specs/features/catalog.md', 'playwright-test-investigator'),
      'deny',
    ],
    ['investigator writes an audit report', write('specs/mutation/a.md', 'playwright-test-investigator'), 'allow'],
    [
      'investigator writes an exploration report',
      write('specs/exploration/notes.md', 'playwright-test-investigator'),
      'deny',
    ],
    ['investigator runs the CLI', bash('npx playwright cli snapshot', 'playwright-test-investigator'), 'allow'],
    [
      'investigator measures a test',
      bash('npm run agentic -- measure catalog "a title" --repeat 20 --workers 4', 'playwright-test-investigator'),
      'allow',
    ],
    [
      'investigator runs the audit',
      bash('npm run mutation:audit -- --feature catalog', 'playwright-test-investigator'),
      'allow',
    ],
    [
      'investigator approves a scenario',
      bash('npm run agentic -- approve a UI-1', 'playwright-test-investigator'),
      'deny',
    ],
    ['investigator checks the app', bash('curl -s http://localhost:3000/', 'playwright-test-investigator'), 'allow'],
    ['investigator posts data', bash('curl -d a=1 http://localhost:3000/', 'playwright-test-investigator'), 'deny'],
    ...['playwright-test-investigator', 'playwright-test-generator', 'playwright-api-tester'].flatMap(agent => [
      [`${agent} reads a diff`, bash('git diff -- src/a.ts', agent), 'allow'],
      [`${agent} reads the log`, bash('git log --oneline -5 -- src/a.ts', agent), 'allow'],
      [`${agent} writes a diff to a file`, bash('git diff --output=x.patch', agent), 'deny'],
      [`${agent} runs git checkout`, bash('git checkout -- src/a.ts', agent), 'deny'],
      [`${agent} runs git stash`, bash('git stash', agent), 'deny'],
      [`${agent} commits`, bash('git commit -m x', agent), 'deny'],
    ]),
    [
      'investigator searches issues',
      bash('gh issue list --repo acme/app --search price', 'playwright-test-investigator'),
      'allow',
    ],
    [
      'investigator files an issue',
      bash('gh issue create --repo acme/app --title x', 'playwright-test-investigator'),
      'deny',
    ],
  ];
  for (const [name, input, expected] of cases) {
    test(name, () => assert.equal(decide(repo, 'pre-tool-guard.mjs', input).decision, expected));
  }

  test('a configured command is allowed for the investigator', () => {
    const custom = sampleRepo({ commands: { traceCorrelate: 'npm run trace:correlate' } });
    assert.equal(
      decide(custom, 'pre-tool-guard.mjs', bash('npm run trace:correlate -- --json', 'playwright-test-investigator'))
        .decision,
      'allow',
    );
  });

  test('the investigator cannot run a command the repo did not list', () => {
    assert.equal(
      decide(repo, 'pre-tool-guard.mjs', bash('npm run trace:correlate', 'playwright-test-investigator')).decision,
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
  const handoff = status =>
    [
      '## Agent Handoff',
      `### Status\n\n${status}`,
      ...['Task', 'Scope', 'Findings', 'Changed files', 'Outstanding issues', 'Recommended next action'].map(
        name => `### ${name}\n\nNone`,
      ),
      '### Verification\n\n[PASS] `npm test`',
    ].join('\n\n');
  const verdict = status =>
    decide(repo, 'subagent-stop.mjs', stop('playwright-test-generator', handoff(status))).decision;
  test('a status may be followed by a sentence', () => {
    for (const status of ['COMPLETED', '`PARTIAL`. The test is written, but it fails.', '**FAILED**: no browser'])
      assert.equal(verdict(status), 'allow', status);
  });
  test('an invented status, or the unfilled list of choices, is sent back', () => {
    for (const status of ['Mostly COMPLETED', 'DONE', 'COMPLETEDISH', '`COMPLETED` | `PARTIAL` | `BLOCKED`'])
      assert.equal(verdict(status), 'block', status);
  });
  test('no specialist may hold or release a scenario', () => {
    for (const agent of ['playwright-test-generator', 'playwright-test-investigator', 'playwright-test-reviewer'])
      for (const sub of ['hold orders UI-1 --reason x', 'release orders UI-1'])
        assert.equal(
          decide(repo, 'pre-tool-guard.mjs', { ...bash(`npm run agentic -- ${sub}`), agent_type: agent }).decision,
          'deny',
        );
  });
  test('another agent is not checked', () =>
    assert.equal(decide(repo, 'subagent-stop.mjs', stop('general-purpose', 'Done.')).decision, 'allow'));
});
