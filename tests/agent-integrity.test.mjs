// What a scoped agent's change or command may contain, not only where it may write.
// Run: npm test
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';
import { bash, decide, sampleRepo } from './support/hook-runner.mjs';

const GUARD = 'pre-tool-guard.mjs';
const SPEC = 'specs/features/catalog.md';
const TEST = 'tests/features/catalog/catalog.ui.acceptance.spec.ts';

const APPROVED = `#### UI-2 · shopper should see the sale price

- Covers: #1
- Oracle: list price less 25%.`;
const PROPOSED = `#### UI-3 · shopper should filter by category

- Covers: #3
- Oracle: the seeded categories.`;
const SPEC_TEXT = `# Catalogue

## Scenarios

- UI-1 · shopper should see every product

## Planned

${APPROVED}

${PROPOSED}

## Rejected
`;
const TEST_TEXT = `test('a', async () => {
  await expect(price).toHaveText('60');
});
test.skip('owned by the suite', async () => {});
`;

const repo = sampleRepo({
  project: { issueRepository: 'acme/app' },
});
mkdirSync(path.join(repo, path.dirname(TEST)), { recursive: true });
writeFileSync(path.join(repo, SPEC), SPEC_TEXT);
writeFileSync(path.join(repo, TEST), TEST_TEXT);
const RECORDS = 'specs/approvals/catalog.json';
mkdirSync(path.join(repo, 'specs/approvals'));
writeFileSync(path.join(repo, RECORDS), JSON.stringify({ version: 1, scenarios: { 'UI-2': { hash: 'x' } } }));

const call = (agent, tool, file, input) => ({
  tool_name: tool,
  agent_type: agent,
  tool_input: { file_path: file, ...input },
});
const edit = (agent, file, from, to) => call(agent, 'Edit', file, { old_string: from, new_string: to });
const check = cases => {
  for (const [name, input, expected] of cases) {
    test(name, () => assert.equal(decide(repo, GUARD, input).decision, expected));
  }
};

const PLANNER = 'playwright-test-planner';
const WRITER = 'playwright-test-generator';
const API = 'playwright-api-tester';
const INVESTIGATOR = 'playwright-test-investigator';
const EXPLORER = 'playwright-exploratory-tester';
const REVIEWER = 'playwright-test-reviewer';

describe('the spec that judges a test', () => {
  const title = '- UI-1 · shopper should see every product';
  const seeded = 'the seeded categories.';
  const approve = agent => call(agent, 'Write', RECORDS, { content: '{}' });
  const run = (agent, command) => bash(`npm run agentic -- ${command}`, agent);
  const changeOracle = agent => edit(agent, SPEC, 'less 25%', 'less 75%');
  const addBlock = (agent, block) => edit(agent, SPEC, '## Rejected', `${block}\n\n## Rejected`);
  check([
    ['the writer lists a title', edit(WRITER, SPEC, title, `${title}\n- UI-4 · shopper should pay`), 'deny'],
    ['the writer changes an oracle', changeOracle(WRITER), 'deny'],
    ['a plugin-namespaced writer changes an oracle', changeOracle(`pw-agentic-core:${WRITER}`), 'deny'],
    ['the API tester changes an oracle', changeOracle(API), 'deny'],
    ['the investigator changes an oracle', changeOracle(INVESTIGATOR), 'deny'],
    ['the writer approves a block', approve(WRITER), 'deny'],
    ['the writer adds a block', addBlock(WRITER, '#### new'), 'deny'],
    ['the writer replaces the whole file', call(WRITER, 'Write', SPEC, { content: '# Catalogue\n' }), 'deny'],
    ['the writer deletes the file', call(WRITER, 'Delete', SPEC, {}), 'deny'],
    ['text that only nearly matches the file', edit(WRITER, SPEC, 'list price  less', 'x'), 'deny'],
    ['the planner adds a proposed block', addBlock(PLANNER, '#### new\n\n- Covers: #4'), 'allow'],
    ['the planner changes a proposed block', edit(PLANNER, SPEC, seeded, 'two seeded categories.'), 'allow'],
    ['the planner approves a block', approve(PLANNER), 'deny'],
    ['the planner changes an approved block', changeOracle(PLANNER), 'deny'],
    ['the writer runs approve', run(WRITER, 'approve catalog UI-3'), 'deny'],
    ['the reviewer accepts a finding', run(REVIEWER, 'accept 1a2b3c4d --base main --reason x'), 'deny'],
    ['the investigator runs migrate', run(INVESTIGATOR, 'migrate --write'), 'deny'],
    ['the main session runs approve', run('', 'approve catalog UI-3'), 'allow'],
  ]);
});

test('nobody edits the approval records by hand', () => {
  const input = { tool_name: 'Write', tool_input: { file_path: RECORDS, content: '{}' } };
  const { decision, reason } = decide(repo, 'guard-edit.mjs', input);
  assert.equal(decision, 'deny');
  assert.match(reason, /agentic approve/);
});

describe('constructs that hide a failure', () => {
  const from = "toHaveText('60')";
  const add = (agent, text) => edit(agent, TEST, from, `${from}; ${text}`);
  check([
    ['test.skip', add(WRITER, 'test.skip()'), 'deny'],
    ['test.describe.only', add(WRITER, "test.describe.only('x', () => {})"), 'deny'],
    ['test.fail', add(WRITER, 'test.fail()'), 'deny'],
    ['@quarantine', add(WRITER, '// @quarantine'), 'deny'],
    ['waitForTimeout', add(WRITER, 'await page.waitForTimeout(500)'), 'deny'],
    ['networkidle', add(API, "await page.waitForLoadState('networkidle')"), 'deny'],
    ['force: true', add(WRITER, 'await b.click({ force: true })'), 'deny'],
    ['retries', add(WRITER, 'test.describe.configure({ retries: 2 })'), 'deny'],
    ['a new file', call(WRITER, 'Write', 'src/ui/a.ts', { content: 'page.waitForTimeout(1)' }), 'deny'],
    ['an ordinary fix', edit(WRITER, TEST, from, "toHaveText('€60')"), 'allow'],
    ['a skip the suite already owns', edit(WRITER, TEST, "test.skip('owned", "test.skip('still owned"), 'allow'],
    ['the main session', add('', 'test.skip()'), 'allow'],
  ]);
});

describe('shell commands of a scoped agent', () => {
  const issue = flags => bash(`gh issue create ${flags} --title 'fix: x' --body 'It \`was\`; wrong'`, EXPLORER);
  const comment = 'gh issue comment https://github.com/o/r/issues/1 --repo acme/app --body x';
  const health = "curl -sS -o /dev/null -w '%{http_code}' http://localhost:3000/";
  check([
    ['a substitution inside double quotes', bash('grep "$(touch x)" AGENTS.md', REVIEWER), 'deny'],
    ['backticks inside double quotes', bash('grep "`touch x`" AGENTS.md', REVIEWER), 'deny'],
    ['an escaped quote before chaining', bash("grep \\' ; touch x \\'", REVIEWER), 'deny'],
    ['a $-quoted string', bash("grep $'\\'' ; touch x '", REVIEWER), 'deny'],
    ['a program in the environment', bash('GIT_EXTERNAL_DIFF=./x git diff', REVIEWER), 'deny'],
    ['a longer script name', bash('npm run lint:fix', REVIEWER), 'deny'],
    ['sort writing a file', bash('sort -ox AGENTS.md', REVIEWER), 'deny'],
    ['a quoted regular expression', bash('grep -rnE "a|b;c$" tests | sort -u', REVIEWER), 'allow'],
    ['the reviewer runs the gate', bash('npm run agentic -- gate --base HEAD', REVIEWER), 'allow'],
    ['the reviewer runs a test through prove', bash('npm run agentic -- prove a "b" --red', REVIEWER), 'deny'],
    ['the writer proves a test', bash('npm run agentic -- prove a "b" --red', WRITER), 'allow'],
    ['prove against production', bash('APP_ENV=prod npm run agentic -- prove a "b" --red', WRITER), 'deny'],
    ['git diff', bash('git diff --stat main...HEAD', REVIEWER), 'allow'],
    ['-u', bash('npx playwright test a.spec.ts -u', INVESTIGATOR), 'deny'],
    ['a quoted option', bash('npx playwright test a.spec.ts "--update-snapshots"', INVESTIGATOR), 'deny'],
    ['a brace expansion', bash('npx playwright test {-u,a.spec.ts}', INVESTIGATOR), 'deny'],
    ['added retries', bash('npx playwright test --retries=3', INVESTIGATOR), 'deny'],
    ['retries turned off', bash('npx playwright test --retries=0 --repeat-each=20', INVESTIGATOR), 'allow'],
    ['a longer timeout', bash('npx playwright test --timeout 120000', INVESTIGATOR), 'deny'],
    ['a title with punctuation', bash('npx playwright test -g "a shopper\'s price (sale); -u"', INVESTIGATOR), 'allow'],
    ['a quoted production environment', bash('APP_ENV="production" npx playwright test', INVESTIGATOR), 'deny'],
    ['a quoted production project', bash('npx playwright test --project "prod"'), 'deny'],
    ['curl -XPOST', bash('curl -s -XPOST http://localhost/api', EXPLORER), 'deny'],
    ['curl --json', bash('curl -s --json {} http://localhost/api', EXPLORER), 'deny'],
    ['a health check', bash(health, EXPLORER), 'allow'],
    ['an issue in the configured repository', issue('--repo acme/app'), 'allow'],
    ['an issue in another repository', issue('--repo other/app'), 'deny'],
    ['a second --repo', issue('--repo acme/app -Rother/app'), 'deny'],
    ['an issue with no repository', issue(''), 'deny'],
    ['an issue body from a file', issue('--repo acme/app --body-file notes.md'), 'deny'],
    ['a comment addressed by URL', bash(comment, EXPLORER), 'deny'],
    ['a push inside double quotes', bash('echo "$(git push)"'), 'deny'],
  ]);
});
