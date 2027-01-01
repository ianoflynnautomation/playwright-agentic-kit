// Guardrails that apply to every agent, and the hooks that do not make a decision.
// Run: npm test
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';
import { SCRIPTS, bash, decide, runHook, sampleRepo, write } from './support/hook-runner.mjs';

const GUARD = 'pre-tool-guard.mjs';

describe('git writes, however they are spelled', () => {
  const repo = sampleRepo();
  const cases = [
    ['git -C <dir>', 'git -C sub commit -m x', 'deny'],
    ['several -c options', 'git -c user.name=a -c user.email=b commit -m x', 'deny'],
    ['git --no-pager', 'git --no-pager push origin main', 'deny'],
    ['env', 'env GIT_TRACE=1 git push', 'deny'],
    ['after &&', 'npm test && git commit -am x', 'deny'],
    ['bash -c', 'bash -c "git commit -m x"', 'deny'],
    ['eval', "eval 'git push'", 'deny'],
    ['the words in a search', 'grep -rn "git commit" docs', 'allow'],
    ['a log filter', 'git log --grep=commit', 'allow'],
    ['git commit-graph', 'git commit-graph verify', 'allow'],
  ];
  for (const [name, command, expected] of cases) {
    test(name, () => assert.equal(decide(repo, GUARD, bash(command)).decision, expected));
  }
  test('the Monitor tool', () =>
    assert.equal(decide(repo, GUARD, { tool_name: 'Monitor', tool_input: { command: 'git push' } }).decision, 'deny'));
});

describe('searching for secrets', () => {
  const repo = sampleRepo();
  const cases = [
    ['a local env file', { path: '.env.local' }, 'deny'],
    ['an env glob', { glob: '.env*' }, 'deny'],
    ['the auth folder', { path: 'playwright/.auth' }, 'deny'],
    ['the example env file', { path: '.env.example' }, 'allow'],
    ['the tests', { path: 'tests', glob: '*.ts' }, 'allow'],
    ['no path', {}, 'allow'],
  ];
  for (const [name, where, expected] of cases) {
    test(name, () => {
      const input = { tool_name: 'Grep', tool_input: { pattern: 'TOKEN', ...where } };
      assert.equal(decide(repo, GUARD, input).decision, expected);
    });
  }
});

describe('project.productionHosts', () => {
  const repo = sampleRepo({ project: { productionHosts: ['shop.example.com', '*.live.example.com'] } });
  const open = url => ({ tool_name: 'mcp__playwright-test__browser_navigate', tool_input: { url } });
  const cases = [
    ['a test run against it', bash('BASE_URL=https://shop.example.com npx playwright test'), 'deny'],
    ['a quoted URL', bash('curl -s "https://shop.example.com/health"'), 'deny'],
    ['a wildcard subdomain', bash('npx playwright cli open https://eu.live.example.com/x'), 'deny'],
    ['a test host with the same ending', bash('curl -s https://dev-shop.example.com/health'), 'allow'],
    ['a longer host', bash('curl -s https://shop.example.com.internal/health'), 'allow'],
    ['a search for the host', bash('grep -rn shop.example.com docs'), 'allow'],
    ['browser navigation to it', open('https://shop.example.com/basket'), 'deny'],
    ['browser navigation elsewhere', open('http://localhost:4317/'), 'allow'],
  ];
  for (const [name, input, expected] of cases) {
    test(name, () => assert.equal(decide(repo, GUARD, input).decision, expected));
  }
  test('a URL instead of a host is a config error', () => {
    const bad = sampleRepo({ project: { productionHosts: ['https://shop.example.com'] } });
    assert.match(decide(bad, 'guard-edit.mjs', write('tests/a.spec.ts')).reason, /productionHosts/);
  });
});

describe('the hand-off check', () => {
  const repo = sampleRepo();
  const handoff = (status, verification) =>
    [
      '## Agent Handoff',
      ...[
        ['Status', status],
        ['Task', 'Review one file'],
        ['Scope', 'One file'],
        ['Findings', 'None'],
        ['Changed files', 'None'],
        ['Verification', verification],
        ['Outstanding issues', 'None'],
        ['Recommended next action', 'None'],
      ].map(([heading, body]) => `### ${heading}\n\n${body}\n`),
    ].join('\n');
  const stop = (message, extra = {}) =>
    decide(repo, 'subagent-stop.mjs', {
      agent_type: 'playwright-test-reviewer',
      last_assistant_message: message,
      ...extra,
    }).decision;

  test('a complete hand-off passes', () =>
    assert.equal(stop(handoff('`COMPLETED`', '[NOT RUN] review only')), 'allow'));
  test('verification without an evidence marker is sent back', () =>
    assert.equal(stop(handoff('COMPLETED', 'All good')), 'block'));
  test('an unknown status is sent back', () => assert.equal(stop(handoff('DONE', '[PASS] `npm run lint`')), 'block'));
  test('the marker may follow an introduction', () =>
    assert.equal(stop(handoff('COMPLETED', 'Commands run:\n\n- [PASS] `npm run lint`')), 'allow'));
  test('headings one level deeper are accepted', () =>
    assert.equal(stop(handoff('COMPLETED', '[PASS] `npm run lint`').replace(/^#/gm, '##')), 'allow'));
  test('an empty section is sent back', () => assert.equal(stop(handoff('COMPLETED', '')), 'block'));
  test('the format shown in the preloaded skill passes its own check', () => {
    const skill = readFileSync(path.join(SCRIPTS, '../../skills/agentic-testing/SKILL.md'), 'utf8');
    const shown = /```markdown\n(## Agent Handoff[\s\S]*?)\n```/.exec(skill)?.[1];
    assert.ok(shown, 'the skill shows the format in a fenced block');
    assert.equal(stop(shown.replace(/`COMPLETED`.*/, 'COMPLETED')), 'allow');
  });
  test('a second attempt is let through, so the agent cannot loop', () =>
    assert.equal(stop('Done.', { stop_hook_active: true }), 'allow'));
});

describe('hooks that make no decision', () => {
  test('format-after-write runs commands.format with the file', () => {
    const repo = sampleRepo({ commands: { format: 'node fmt.cjs --write' } });
    writeFileSync(
      path.join(repo, 'fmt.cjs'),
      "require('fs').writeFileSync('ran.json', JSON.stringify(process.argv.slice(2)));",
    );
    writeFileSync(path.join(repo, 'a $(x).ts'), '');
    assert.equal(decide(repo, 'format-after-write.mjs', write('a $(x).ts')).decision, 'allow');
    const ran = JSON.parse(readFileSync(path.join(repo, 'ran.json'), 'utf8'));
    assert.deepEqual(ran, ['--write', path.join(repo, 'a $(x).ts')]);
  });
  test('format-after-write does not block a repository without Prettier', () => {
    const repo = sampleRepo();
    writeFileSync(path.join(repo, 'a.md'), '# a\n');
    assert.equal(decide(repo, 'format-after-write.mjs', write('a.md')).decision, 'allow');
  });
  test('precompact adds the configured ledger', () => {
    const repo = sampleRepo({ paths: { workflowLedger: 'state.md' } });
    writeFileSync(path.join(repo, 'state.md'), 'Approved: shopper should see the sale price');
    assert.match(runHook(repo, 'precompact-workflow.mjs', {}).stdout, /shopper should see the sale price/);
  });
  test('precompact says when there is no ledger', () => {
    assert.match(runHook(sampleRepo(), 'precompact-workflow.mjs', {}).stdout, /No .* ledger exists/);
  });
});
