// The setup doctor on sample repositories.
// Run: npm test
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { sampleRepo } from './support/hook-runner.mjs';

const DOCTOR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../plugins/pw-agentic-core/skills/agentic-setup/scripts/doctor.mjs',
);

const put = (repo, file, content) => {
  mkdirSync(path.dirname(path.join(repo, file)), { recursive: true });
  writeFileSync(path.join(repo, file), typeof content === 'string' ? content : JSON.stringify(content));
};

/** A repository that passes every check. */
function readyRepo(config = {}) {
  const repo = sampleRepo({ project: { productionHosts: ['shop.example.com'] }, ...config });
  spawnSync('git', ['init', '-q'], { cwd: repo });
  put(repo, '.gitignore', 'playwright/.auth/\n.agentic/\nnode_modules/\n');
  put(repo, 'node_modules/@playwright/test/package.json', { version: '1.65.1' });
  put(repo, 'package.json', {
    scripts: { 'spec:check': 'x', typecheck: 'x', lint: 'x', 'mutation:audit': 'x', agentic: 'x' },
  });
  put(repo, 'playwright.config.ts', '');
  put(repo, '.mcp.json', { mcpServers: { 'playwright-test': { command: 'npx' } } });
  put(repo, 'AGENTS.md', '# Rules');
  put(repo, 'tests/seed.spec.ts', '');
  put(repo, 'tests/agents/explore.spec.ts', '');
  put(repo, 'tests/features/.keep', '');
  put(repo, 'specs/templates/feature-spec.md', '');
  put(repo, 'src/ui/mutation.ts', 'process.env.PW_MUTANT');
  return repo;
}

function doctor(repo) {
  const run = spawnSync('node', [DOCTOR, '--json'], { cwd: repo, encoding: 'utf8' });
  const { ready, results } = JSON.parse(run.stdout);
  return { exit: run.status, ready, at: level => results.filter(r => r.level === level).map(r => r.check), results };
}

describe('agentic-setup doctor', () => {
  test('a complete repository has no failure', () => {
    const run = doctor(readyRepo());
    assert.deepEqual(run.at('FAIL'), []);
    assert.equal(run.exit, 0);
    assert.deepEqual(run.at('WARN'), ['project.conventionsSkill', 'project.environmentsSkill']);
  });

  test('an empty repository fails, and says how to fix each failure', () => {
    const run = doctor(sampleRepo());
    assert.equal(run.exit, 1);
    assert.equal(run.ready, false);
    assert.ok(run.at('FAIL').includes('playwright'));
    assert.ok(run.results.filter(r => r.level === 'FAIL').every(r => r.fix));
  });

  test('a misspelled key is named, because the loader ignores it', () => {
    const run = doctor(readyRepo({ paths: { featureSpec: 'docs' }, projects: {} }));
    const config = run.results.find(r => r.check === 'config');
    assert.equal(config.level, 'FAIL');
    assert.match(config.detail, /paths\.featureSpec, projects/);
  });

  test('instructions that name a retired agent are listed with its replacement', () => {
    const repo = readyRepo();
    put(repo, 'AGENTS.md', 'A flaky test goes to `playwright-flake-hunter`.');
    const [found] = doctor(repo).results.filter(r => r.check === 'retired agent');
    assert.equal(found.level, 'WARN');
    assert.match(`${found.detail} ${found.fix}`, /AGENTS\.md.*playwright-test-investigator/);
  });

  test('extra commands are allowed', () => {
    const run = doctor(readyRepo({ commands: { traceCorrelate: 'node trace.mjs' } }));
    assert.deepEqual(run.at('FAIL'), []);
  });

  test('a command whose script is missing fails', () => {
    assert.deepEqual(doctor(readyRepo({ commands: { lint: 'npm run lint:all' } })).at('FAIL'), ['commands.lint']);
  });

  test('sign-in state that git would commit fails', () => {
    const repo = readyRepo();
    put(repo, '.gitignore', 'node_modules/\n');
    assert.deepEqual(doctor(repo).at('FAIL'), ['paths.authState is ignored by git']);
  });

  test('a ledger under .claude/ is reported, because every write there needs approval', () => {
    const repo = readyRepo({ paths: { workflowLedger: '.claude/state/ledger.md' } });
    assert.ok(doctor(repo).at('WARN').includes('paths.workflowLedger'));
  });

  test('hooks registered twice are reported', () => {
    const repo = readyRepo();
    put(repo, '.claude/settings.json', {
      enabledPlugins: { 'pw-agentic-core@playwright-agentic-kit': true },
      hooks: { PreToolUse: [{ hooks: [{ command: 'node x/pre-tool-guard.mjs' }] }] },
    });
    assert.ok(doctor(repo).at('WARN').includes('hooks'));
  });

  const fromPackage = {
    extraKnownMarketplaces: {
      kit: { source: { source: 'directory', path: './node_modules/playwright-agentic-kit' } },
    },
    enabledPlugins: { 'pw-agentic-core@kit': true, 'pw-agentic-tracing@kit': true, 'pw-agentic-bdd@kit': false },
  };

  test('a plugin turned on from a folder that is not installed fails', () => {
    const repo = readyRepo();
    put(repo, '.claude/settings.json', fromPackage);
    assert.deepEqual(doctor(repo).at('FAIL'), ['plugin pw-agentic-core', 'plugin pw-agentic-tracing']);
  });

  test('a skill from an installed plugin counts, and one from a plugin that is off does not', () => {
    const repo = readyRepo({ integrations: ['trace-correlation'], practices: { scenarioStyle: 'playwright-bdd' } });
    put(repo, '.claude/settings.json', fromPackage);
    const plugins = 'node_modules/playwright-agentic-kit/plugins';
    for (const name of ['core', 'tracing', 'bdd']) {
      put(repo, `${plugins}/pw-agentic-${name}/.claude-plugin/plugin.json`, {});
    }
    put(repo, `${plugins}/pw-agentic-tracing/skills/trace-correlation/SKILL.md`, '');
    put(repo, `${plugins}/pw-agentic-bdd/skills/playwright-bdd/SKILL.md`, '');
    const result = doctor(repo);
    assert.deepEqual(result.at('FAIL'), []);
    assert.ok(result.at('PASS').includes('integrations'));
    assert.ok(result.at('WARN').includes('practices.scenarioStyle'));
  });
});
