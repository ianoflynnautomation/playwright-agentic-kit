#!/usr/bin/env node
// Mutation audit: do a feature's UI specs notice when the data they show is wrong?
//
//   npm run mutation:audit -- --feature orders [--project chromium] [--only <regex>] [--spec <file>]
//
// 1. Baseline: run the spec once with PW_MUTANT=observe. Every test must pass, and the
//    run records which list resources it reads and which item fields they carry.
// 2. One run per mutant (structural operators per resource, rotate + mangle per field),
//    with PW_MUTANT=<resource>:<operator>[:<field>] (the suite's fixture applies it; see
//    references/mutation-fixture.md in the agentic-setup skill).
// 3. Killed = at least one test failed. Survived = all passed although the mutant
//    changed a response. No-op = the mutant changed nothing (equivalent, or unread).
//    Each kill records the first line of the failing test's error, so a timeout or a
//    crash can be told apart from an assertion that noticed the wrong value.
//
// Tests of scenarios marked `- Status: held` in the feature spec stay red by design
// (the application is known to be wrong), so they are left out of the baseline and of
// every verdict, and listed. Skipped tests are listed too: they are never mutated.
//
// Writes playwright/.cache/mutation/<feature>-<stamp>.{json,md} (gitignored) and prints
// the table. Only the environments in mutationAudit.allowedEnvs: it reruns the spec dozens of times.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { fillPattern, loadConfig, specPath } from '../lib/agentic-config.mjs';
import { normalise, specParser } from '../lib/spec.mjs';

const STRUCTURAL = ['drop-first', 'drop-last', 'duplicate-first', 'reverse', 'empty', 'total-plus-one'];
const FIELD = ['rotate', 'mangle'];
const { config } = loadConfig(process.cwd());
const ALLOWED_ENVS = new Set(config.mutationAudit.allowedEnvs);

const { values: args } = parseArgs({
  options: {
    feature: { type: 'string' },
    spec: { type: 'string' },
    project: { type: 'string', default: config.mutationAudit.project },
    only: { type: 'string' },
  },
});
if (!args.feature) {
  console.error('usage: npm run mutation:audit -- --feature <name> [--project p] [--only regex] [--spec file]');
  process.exit(1);
}
const appEnv = process.env.APP_ENV ?? readDotEnv('APP_ENV') ?? 'local';
if (!ALLOWED_ENVS.has(appEnv)) {
  console.error(`mutation audit runs against ${[...ALLOWED_ENVS].join(' or ')} only (APP_ENV=${appEnv})`);
  process.exit(1);
}

const spec =
  args.spec ??
  fillPattern(config.mutationAudit.specPattern, { featureTests: config.paths.featureTests, feature: args.feature });
const outDir = path.join('playwright', '.cache', 'mutation');
mkdirSync(outDir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);

/** Normalised titles of the feature's held scenarios; none when the spec is missing. */
function heldTitles() {
  const file = specPath(config.paths, args.feature);
  if (!existsSync(file)) return new Set();
  const { readSpec } = specParser({ tests: config.paths.tests, requirementId: config.specCheck.requirementId });
  const { blocks } = readSpec(readFileSync(file, 'utf8'));
  return new Set(blocks.filter(block => block.held !== null).map(block => normalise(block.title)));
}
const held = heldTitles();

const COLOUR = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g');

/** The first line of a failed test's error, without colour codes. */
function firstError(test) {
  const result = (test.results ?? []).findLast(r => r.error || r.errors?.length) ?? {};
  const message = result.error?.message ?? result.errors?.[0]?.message ?? '';
  return message.replace(COLOUR, '').split('\n').find(line => line.trim())?.trim() ?? '';
}

function readDotEnv(key) {
  try {
    const line = readFileSync('.env', 'utf8')
      .split('\n')
      .find(l => l.startsWith(`${key}=`));
    return line?.slice(key.length + 1).trim();
  } catch {
    return undefined;
  }
}

function run(mutant) {
  const report = path.join(outDir, 'last-run.json');
  spawnSync(
    'npx',
    [
      'playwright',
      'test',
      '-c',
      config.playwright.uiConfig,
      spec,
      `--project=${args.project}`,
      '--reporter=json',
      '--retries=0',
      '--max-failures=0',
    ],
    {
      env: { ...process.env, PW_MUTANT: mutant, PLAYWRIGHT_JSON_OUTPUT_NAME: report, PLAYWRIGHT_HTML_OPEN: 'never' },
      stdio: ['ignore', 'ignore', 'pipe'],
      encoding: 'utf8',
    },
  );
  const json = JSON.parse(readFileSync(report, 'utf8'));
  const tests = [];
  const walk = suite => {
    for (const s of suite.specs ?? []) {
      for (const t of s.tests ?? []) {
        const annotations = [...(t.annotations ?? []), ...(t.results ?? []).flatMap(r => r.annotations ?? [])];
        const mutation = annotations.find(a => a.type === 'mutation');
        tests.push({
          title: s.title,
          status: t.status,
          held: held.has(normalise(s.title)),
          error: t.status === 'unexpected' ? firstError(t) : '',
          report: mutation ? JSON.parse(mutation.description) : { applied: 0, observed: {} },
        });
      }
    }
    for (const child of suite.suites ?? []) walk(child);
  };
  for (const suite of json.suites ?? []) walk(suite);
  return tests;
}

console.log(`baseline: ${spec} on ${args.project} (APP_ENV=${appEnv})`);
const all = run('observe');
const heldTests = all.filter(t => t.held).map(t => t.title);
const baseline = all.filter(t => !t.held);
const skipped = baseline.filter(t => t.status === 'skipped').map(t => t.title);
if (heldTests.length) console.log(`left out, held: ${heldTests.join(' | ')}`);
if (skipped.length) console.log(`skipped, never mutated: ${skipped.join(' | ')}`);
const broken = baseline.filter(t => t.status !== 'expected' && t.status !== 'skipped');
if (baseline.length === 0 || broken.length > 0) {
  console.error(`baseline must be green; failing: ${broken.map(t => t.title).join(' | ') || 'no tests ran'}`);
  process.exit(1);
}

const observed = {};
for (const t of baseline) {
  for (const [resource, fields] of Object.entries(t.report.observed)) {
    observed[resource] = [...new Set([...(observed[resource] ?? []), ...fields])].sort();
  }
}
const only = args.only ? new RegExp(args.only) : undefined;
const mutants = Object.entries(observed)
  .flatMap(([resource, fields]) => [
    ...STRUCTURAL.map(op => `${resource}:${op}`),
    ...fields.flatMap(field => FIELD.map(op => `${resource}:${op}:${field}`)),
  ])
  .filter(m => !only || only.test(m));
console.log(
  `${baseline.length} tests · resources: ${Object.keys(observed).join(', ') || 'none'} · ${mutants.length} mutants`,
);

const results = [];
for (const [i, mutant] of mutants.entries()) {
  const tests = run(mutant).filter(t => !t.held);
  const applied = tests.reduce((n, t) => n + t.report.applied, 0);
  const kills = tests.filter(t => t.status === 'unexpected').map(t => ({ title: t.title, error: t.error }));
  const killers = kills.map(k => k.title);
  const verdict = killers.length > 0 ? 'killed' : applied === 0 ? 'no-op' : 'survived';
  results.push({ mutant, verdict, applied, killers, kills });
  console.log(
    `[${i + 1}/${mutants.length}] ${verdict.padEnd(8)} ${mutant}${killers.length ? `  (${killers.length} failed)` : ''}`,
  );
}

const count = v => results.filter(r => r.verdict === v).length;
const scored = count('killed') + count('survived');
const score = scored === 0 ? 'n/a' : `${Math.round((100 * count('killed')) / scored)}%`;
const summary = {
  feature: args.feature,
  spec,
  project: args.project,
  appEnv,
  stamp,
  score,
  held: heldTests,
  skipped,
  observed,
  results,
};
const cell = text => text.replace(/\|/g, '\\|').slice(0, 160);

const md = [
  `# Mutation audit: ${args.feature} (${stamp})`,
  '',
  `Spec \`${spec}\` · project \`${args.project}\` · APP_ENV \`${appEnv}\` · ${baseline.length} tests`,
  '',
  `**Score ${score}**: ${count('killed')} killed · ${count('survived')} survived · ${count('no-op')} no-op`,
  '',
  ...(heldTests.length ? [`Left out, held: ${heldTests.map(t => `\`${t}\``).join(', ')}`, ''] : []),
  ...(skipped.length ? [`Skipped, never mutated: ${skipped.map(t => `\`${t}\``).join(', ')}`, ''] : []),
  '| Verdict | Mutant | Responses changed | Killed by |',
  '| --- | --- | --- | --- |',
  ...['survived', 'killed', 'no-op'].flatMap(v =>
    results
      .filter(r => r.verdict === v)
      .map(
        r =>
          `| ${v} | \`${r.mutant}\` | ${r.applied} | ${r.kills.map(k => cell(k.error ? `${k.title}: ${k.error}` : k.title)).join('<br>') || '—'} |`,
      ),
  ),
  '',
].join('\n');

const base = path.join(outDir, `${args.feature}-${stamp}`);
writeFileSync(`${base}.json`, `${JSON.stringify(summary, null, 2)}\n`);
writeFileSync(`${base}.md`, md);
console.log(`\nscore ${score} · ${count('survived')} survived · report ${base}.md`);
