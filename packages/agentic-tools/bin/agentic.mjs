#!/usr/bin/env node
/**
 * agentic: what the agents would otherwise have to work out, or claim, by themselves.
 *
 *   agentic status [feature] [--json]        where each planned scenario stands
 *   agentic show <feature> <scenario>        one scenario block, without the rest of the spec
 *   agentic approve <feature> <scenario>...  record that the user approved these scenarios
 *   agentic revoke <feature> <id>...         remove their approval
 *   agentic hold <feature> <scenario> --reason "<why>"
 *                                            mark it held: the application contradicts it
 *   agentic release <feature> <scenario>     end the hold
 *   agentic prove <feature> <scenario> --red | --green [--project <name>]
 *                                            run the test and record the result as evidence
 *   agentic measure <feature> <scenario> [--repeat 20] [--workers <n>] [--project <name>] [--json]
 *                                            run the test many times and report its failure rate
 *   agentic classify [report.json] [--json]  group a run's failures and explain the obvious ones
 *   agentic gate --base <ref> [--strict] [--evidence] [--json]
 *                                            does this change make the tests weaker?
 *   agentic accept <finding> --base <ref> --reason "<why>"
 *                                            let one 'weaker' finding through, on the record
 *   agentic migrate [--write]                convert specs from the format before 3.0
 *
 * A <scenario> is an id such as UI-14, or its title in quotes.
 *
 * An approval is a hash of the scenario's title, Covers, oracle, steps and expected results, so
 * editing any of them ends it. Approvals and accepted findings are in paths.approvals. The
 * control is a code owner's review of that folder, not this command.
 *
 * A hold is a `- Status: held` line in the scenario's block. It keeps the approval, and it does not
 * skip the test, which goes on failing until the application is fixed. To end it after the fix, prove
 * the test red with its assertion broken on purpose, prove it green, and then release it.
 *
 * The gate compares the working tree, committed or not, with the point where it left <ref>.
 * --strict exits 1 when a finding is 'weaker' and not accepted. --evidence also checks that each
 * new or changed test has a matching red and green run on this machine.
 *
 * prove --red: run it while the assertion is broken on purpose; the test must fail on that
 * assertion. prove --green: run it after the repair; every repeat must pass.
 *
 * measure and classify change nothing. classify reads test-results/results.json by default and only
 * names a cause that the report itself shows; the rest it calls unresolved.
 *
 * Exit codes: 0 done, 1 not proven, a run failed (measure) or (--strict) weaker, 2 the command could not run.
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  appendFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { CONFIG_FILE, asDir, escapeRegExp, loadConfig, specFeature, specPath } from '../lib/agentic-config.mjs';
import { byLevel, compareChange } from '../lib/gate.mjs';
import { classifyReport, plain, readReport } from '../lib/report.mjs';
import { findTests, scan } from '../lib/source.mjs';
import {
  contractHash,
  formatApprovals,
  migrateSpec,
  normalise,
  parseApprovals,
  scenarioSets,
  scenarioSlug,
  setHeld,
  specParser,
} from '../lib/spec.mjs';

const ROOT = process.cwd();
const CODE = /\.[cm]?tsx?$/;

function stop(message) {
  console.error(`agentic: ${message}`);
  process.exit(2);
}

const config = (() => {
  try {
    return loadConfig(ROOT).config;
  } catch (error) {
    return stop(error.message);
  }
})();
const { paths, playwright } = config;
const SPECS = asDir(paths.featureSpecs);
const TESTS = asDir(paths.tests);
const APPROVALS = asDir(paths.approvals);
const testFile = new RegExp(config.specCheck.testFile);
const isTestFile = file => testFile.test(file);
const featureOf = file => specFeature(paths, file);
const { readSpec } = specParser({ tests: paths.tests, requirementId: config.specCheck.requirementId });

const isFile = rel => {
  const stat = lstatSync(path.join(ROOT, rel), { throwIfNoEntry: false });
  return stat?.isFile() ?? false;
};
const read = rel => readFileSync(path.join(ROOT, rel), 'utf8');

function walk(rel) {
  const abs = path.join(ROOT, rel);
  if (!existsSync(abs)) return [];
  return readdirSync(abs, { withFileTypes: true }).flatMap(entry => {
    if (entry.name === 'node_modules') return [];
    const child = `${asDir(rel)}${entry.name}`;
    if (entry.isDirectory()) return walk(child);
    return entry.isFile() ? [child] : [];
  });
}

const specFiles = () =>
  existsSync(path.join(ROOT, SPECS))
    ? walk(SPECS).filter(file => featureOf(file) !== null)
    : stop(`no ${SPECS} folder`);

const approvalsFile = feature => `${APPROVALS}${feature}.json`;

function readApprovals(feature, text) {
  if (text === null) return {};
  try {
    return parseApprovals(text);
  } catch (error) {
    return stop(`${approvalsFile(feature)} cannot be read: ${error.message}`);
  }
}
const approvalsNow = feature =>
  readApprovals(feature, isFile(approvalsFile(feature)) ? read(approvalsFile(feature)) : null);

function write(file, text) {
  mkdirSync(path.dirname(path.join(ROOT, file)), { recursive: true });
  writeFileSync(path.join(ROOT, file), text);
}

function featureSpec(feature) {
  const file = specPath(paths, feature);
  if (!/^[\w.-]+$/.test(feature) || !isFile(file)) stop(`no spec file ${file}`);
  return { file, feature, approvals: approvalsNow(feature), ...readSpec(read(file)) };
}

function sliceTests(spec) {
  const slice = spec.slice ?? `${asDir(paths.featureTests)}${spec.feature}/`;
  const files = isFile(slice) ? [slice] : walk(slice).filter(isTestFile);
  return files.flatMap(file => findTests(scan(read(file))).map(test => ({ ...test, file })));
}

/** The one item with this id or title, or else the one whose title contains the text. */
function pick(items, wanted, what) {
  const byId = items.find(item => item.id && item.id === wanted);
  if (byId) return byId;
  const key = normalise(wanted);
  const exact = items.filter(item => normalise(item.title) === key);
  const found = exact.length > 0 ? exact : items.filter(item => normalise(item.title).includes(key));
  if (found.length === 1) return found[0];
  if (found.length === 0) return null;
  return stop(`${found.length} ${what} match "${wanted}":\n${found.map(item => `  - ${item.title}`).join('\n')}`);
}

const PLACEHOLDER = /\$\{[^}]*\}|<[^>]+>/;

/**
 * The item whose title has placeholders that this full title fills in, as a report prints it:
 * `open /shop by selecting "Shop"` for `open ${path} by selecting "${name}"`. The title with the
 * most fixed text wins.
 */
function pickFilled(items, full) {
  const wanted = full.replace(/\s+/g, ' ').trim();
  const fixed = item => item.title.split(PLACEHOLDER).join('').length;
  return (
    items
      .filter(({ title }) => PLACEHOLDER.test(title))
      .filter(({ title }) => new RegExp(`^${title.split(PLACEHOLDER).map(escapeRegExp).join('.+')}$`).test(wanted))
      .sort((a, b) => fixed(b) - fixed(a))[0] ?? null
  );
}

// --- status and show ---

function status(features, json) {
  const records = features.map(feature => {
    const spec = featureSpec(feature);
    return {
      feature,
      spec: spec.file,
      slice: spec.slice,
      scenarios: scenarioSets(spec, sliceTests(spec), spec.approvals),
    };
  });
  if (json) return console.log(JSON.stringify({ version: 1, features: records }, null, 2));
  for (const { spec, scenarios } of records) {
    console.log(spec);
    for (const set of ['held', 'approved', 'changed', 'proposed', 'incomplete', 'skipped', 'implemented']) {
      const rows = scenarios.filter(row => row.set === set);
      if (rows.length === 0) continue;
      console.log(`  ${set}: ${rows.length}`);
      // The implemented ones are usually most of the file, so only the odd ones are named.
      for (const row of rows.filter(item => set !== 'implemented' || item.reason)) {
        const note = [row.layer, row.covers, row.reason].filter(Boolean).join(' · ');
        console.log(`    - ${row.id ? `${row.id} ` : ''}${row.title}${note ? ` (${note})` : ''}`);
      }
    }
  }
}

function show(feature, title) {
  const spec = featureSpec(feature);
  const block = pick(spec.blocks, title, 'scenarios') ?? pickFilled(spec.blocks, title);
  if (!block) stop(`no planned scenario in ${spec.file} matches "${title}"`);
  const [row] = scenarioSets({ ...spec, blocks: [block] }, sliceTests(spec), spec.approvals);
  console.log(
    `${spec.file}:${block.line} · ${row.set} · approval: ${row.approval}${row.test ? ` · ${row.test}` : ''}\n\n${block.text}`,
  );
}

// --- approvals ---

const today = () => new Date().toISOString().slice(0, 10);

function approve(feature, wanted) {
  const spec = featureSpec(feature);
  const rows = scenarioSets(spec, sliceTests(spec), spec.approvals);
  // Every name is checked before anything is written, so a typo approves nothing.
  const chosen = wanted.map(name => {
    const block = pick(spec.blocks, name, 'scenarios') ?? stop(`no planned scenario in ${spec.file} matches "${name}"`);
    const row = rows[spec.blocks.indexOf(block)];
    if (!block.id) stop(`"${block.title}" has no id; run agentic migrate`);
    if (['incomplete', 'skipped', 'held'].includes(row.set)) stop(`${block.id} cannot be approved: ${row.reason}`);
    return block;
  });
  const records = { ...spec.approvals };
  for (const block of chosen) {
    const hash = contractHash(block);
    const same = records[block.id]?.hash === hash && !records[block.id].migrated;
    if (!same) records[block.id] = { hash, at: today() };
    console.log(`${same ? 'already approved' : 'approved'}: ${block.id} ${block.title}`);
  }
  write(approvalsFile(feature), formatApprovals(feature, records));
}

function revoke(feature, ids) {
  // The spec may already be gone, so only the records are read.
  if (!/^[\w.-]+$/.test(feature)) stop('the feature name is not valid');
  const records = { ...approvalsNow(feature) };
  for (const id of ids) if (!records[id]) stop(`${approvalsFile(feature)} has no approval for ${id}`);
  for (const id of ids) delete records[id];
  if (Object.keys(records).length > 0) write(approvalsFile(feature), formatApprovals(feature, records));
  else rmSync(path.join(ROOT, approvalsFile(feature)));
  console.log(`revoked: ${ids.join(', ')}`);
}

/** Marks one scenario held, or ends its hold when `reason` is null. */
function hold(feature, wanted, reason) {
  const spec = featureSpec(feature);
  const block =
    pick(spec.blocks, wanted, 'scenarios') ?? stop(`no planned scenario in ${spec.file} matches "${wanted}"`);
  const name = `${block.id ?? ''} ${block.title}`.trim();
  if (reason === null && block.held === null) stop(`"${name}" is not held`);
  if (reason !== null && block.held === null && block.status) stop(`"${name}" already has Status: ${block.status}`);
  write(spec.file, setHeld(read(spec.file), block, reason?.replace(/\s+/g, ' ').trim() ?? null));
  console.log(`${reason === null ? 'released' : 'held'}: ${name}`);
  const ledger = paths.workflowLedger;
  if (reason === null && isFile(ledger) && read(ledger).includes(block.title)) {
    console.log(`  ${ledger} still mentions it; correct that note`);
  }
}

function migrate(save) {
  let changed = 0;
  for (const file of specFiles()) {
    const feature = featureOf(file);
    const before = read(file);
    const spec = featureSpec(feature);
    const tested = new Set(sliceTests(spec).map(test => normalise(test.title)));
    const isTested = title => tested.has(normalise(title));
    const { md, records } = migrateSpec(before, { readSpec, isTested, at: today() });
    const added = Object.fromEntries(Object.entries(records).filter(([id]) => !spec.approvals[id]));
    if (md === before && Object.keys(added).length === 0) continue;
    changed += 1;
    console.log(`${file}: ${readSpec(md).blocks.length} scenario blocks, ${Object.keys(added).length} approvals`);
    if (!save) continue;
    write(file, md);
    if (Object.keys(added).length > 0) {
      write(approvalsFile(feature), formatApprovals(feature, { ...added, ...spec.approvals }));
    }
  }
  if (changed === 0) console.log('agentic migrate: every spec is in the current format.');
  else if (!save) console.log('\nNothing was written. Run it again with --write.');
  else {
    console.log(
      `\nScenarios that were approved or already have a test now have an approval marked "migrated".\n` +
        `Nobody reviewed them one by one: review the files in ${APPROVALS} before you commit them.`,
    );
  }
}

// --- prove ---

const evidenceFile = (feature, title) => `${asDir(paths.evidence)}${feature}/${scenarioSlug(title)}.json`;

function readEvidence(file) {
  try {
    return JSON.parse(read(file));
  } catch {
    return null;
  }
}

/** One hash of all test code, so a red run can be told apart from the green one. */
function codeHash() {
  const hash = createHash('sha256');
  const roots = [...new Set([paths.tests, paths.uiSources, paths.apiSources])];
  for (const file of roots
    .flatMap(walk)
    .filter(name => CODE.test(name))
    .sort())
    hash.update(`${file}\0${read(file)}\0`);
  return hash.digest('hex').slice(0, 16);
}

function runTest({ file, title, isApi }, { project, repeat, workers = null, trace = false }) {
  const dir = mkdtempSync(path.join(tmpdir(), 'agentic-prove-'));
  const report = path.join(dir, 'report.json');
  const pattern = title
    .split(/\$\{[^}]*\}/)
    .map(escapeRegExp)
    .join('.*');
  // The API config's projects are the suite's own, so only a UI run has a default.
  const target = project ?? (isApi ? null : playwright.testProject);
  const args = [
    ...['playwright', 'test', '-c', isApi ? playwright.apiConfig : playwright.uiConfig, escapeRegExp(file)],
    ...(target ? [`--project=${target}`] : []),
    ...(workers ? [`--workers=${workers}`] : []),
    ...(trace ? ['--trace=retain-on-failure'] : []),
    ...['-g', pattern, '--reporter=json', '--retries=0', '--max-failures=0', `--repeat-each=${repeat}`],
  ];
  try {
    const run = spawnSync('npx', args, {
      cwd: ROOT,
      env: { ...process.env, PLAYWRIGHT_JSON_OUTPUT_NAME: report, PLAYWRIGHT_HTML_OPEN: 'never' },
      stdio: ['ignore', 'ignore', 'inherit'],
    });
    if (run.error) stop(`could not start Playwright: ${run.error.message}`);
    if (!existsSync(report)) stop('Playwright wrote no report; run the test by itself to see why');
    const json = JSON.parse(readFileSync(report, 'utf8'));
    const title_ = new RegExp(`^${pattern}$`);
    const rows = readReport(json).filter(row => title_.test(row.title));
    const results = rows.map(row => ({ status: row.status, last: row.attempts.at(-1) }));
    if (results.length === 0) {
      const why = json.errors?.[0]?.message;
      stop(`the test did not run${why ? `: ${plain(why).split('\n')[0]}` : '; check the title, file and project'}`);
    }
    return { results, project: target, json };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** The title of the innermost `test.step` that failed. */
function failingStep(steps = []) {
  const failed = steps.find(step => step.error);
  return failed ? (failingStep(failed.steps) ?? failed.title) : null;
}

/** The test for a scenario id or title. */
function testFor(spec, title) {
  const scenarios = [...spec.blocks, ...spec.numbered];
  const named = scenarios.find(item => item.id === title)?.title ?? title;
  // The scenario's id says which config runs it, so a suite may name its API files as it likes.
  const isApi = test => /^API-/.test(scenarios.find(item => normalise(item.title) === normalise(test.title))?.id ?? '');
  const tests = sliceTests(spec).map(test => ({ ...test, isApi: isApi(test) }));
  const found = pick(tests, named, 'tests');
  if (found) return found;
  const filled = pickFilled(tests, named);
  // `only` is the one title that was asked for. `prove` ignores it: its evidence is for every title.
  return filled
    ? { ...filled, only: named.replace(/\s+/g, ' ').trim() }
    : stop(`no test in ${spec.slice ?? 'the slice'} matches "${title}"`);
}

function prove(feature, title, { red, project }) {
  const spec = featureSpec(feature);
  const test = testFor(spec, title);
  const block = spec.blocks.find(item => normalise(item.title) === normalise(test.title));
  const file = evidenceFile(feature, test.title);
  const repeat = red ? 1 : config.project.repeatEach;
  const before = { testHash: test.hash, codeHash: codeHash(), mutant: process.env.PW_MUTANT || null };
  const { results, project: ran } = runTest(test, { project, repeat });
  if (codeHash() !== before.codeHash) stop('the test code changed during the run; run it again');
  const at = new Date().toISOString();
  const refuse = why => {
    console.log(`NOT PROVEN (${red ? 'red' : 'green'}): ${test.title}\n  ${why}`);
    process.exit(1);
  };
  const save = evidence => {
    write(file, `${JSON.stringify(evidence, null, 2)}\n`);
  };
  const base = { version: 1, feature, title: test.title, file: test.file };

  if (red) {
    const failed = results.find(item => item.status === 'unexpected');
    if (!failed) refuse('the test passed, so it does not notice the broken assertion');
    const error = plain(failed.last?.error?.message ?? failed.last?.errors?.[0]?.message ?? '');
    const step = failingStep(failed.last?.steps);
    if (!/\bexpect\b|\bExpected\b/.test(error)) {
      refuse(`it failed, but not on an assertion: ${error.split('\n')[0] || 'no error message'}`);
    }
    const expected = block?.expected.map(normalise) ?? [];
    if (
      config.specCheck.stepAgreement === 'strict' &&
      expected.length > 0 &&
      !(step && expected.includes(normalise(step)))
    ) {
      refuse(`it failed in "${step ?? 'no step'}", which is not one of the scenario's expected results`);
    }
    const first = error.split('\n')[0];
    save({ ...base, red: { at, project: ran, ...before, step, error: first } });
    console.log(`RED: ${test.title}\n  failed in "${step ?? test.title}": ${first}\n  ${file}`);
    return;
  }

  const passed = results.filter(item => item.status === 'expected').length;
  if (passed < results.length || passed < repeat)
    refuse(`${passed} of ${results.length} runs passed; ${repeat} needed`);
  if (before.mutant) refuse('PW_MUTANT is set, so this run read corrupted data');
  const previous = readEvidence(file);
  const evidence = { ...base, red: previous?.red ?? null, green: { at, project: ran, ...before, repeat, passed } };
  save(evidence);
  console.log(`GREEN: ${test.title}\n  ${passed} of ${passed} runs passed\n  ${file}`);
  const gap = evidenceProblem(evidence, test);
  if (gap) refuse(gap);
  if (block && block.held !== null)
    console.log(`  still held; run agentic release ${feature} ${block.id ?? `"${block.title}"`}`);
}

/** Why recorded evidence does not prove this version of the test, or null. */
function evidenceProblem(evidence, test) {
  if (!evidence?.green) return 'no green run is recorded (agentic prove --green)';
  if (evidence.green.testHash !== test.hash) return 'the test changed after its green run';
  if (evidence.green.passed < config.project.repeatEach) return `fewer than ${config.project.repeatEach} passing runs`;
  if (!evidence.red) return 'no red run is recorded (agentic prove --red)';
  if (!evidence.red.mutant && evidence.red.codeHash === evidence.green.codeHash) {
    return 'the same code failed and then passed, so the red run does not show what it proves; break the assertion on purpose, run --red, restore it, and run --green again';
  }
  return null;
}

// --- measure and classify ---

const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function printGroups(groups) {
  for (const group of groups) {
    console.log(`\n${group.hint ?? 'unresolved'}${group.why ? ` (${group.why})` : ''}: ${group.signature}`);
    for (const test of group.tests) {
      const where = `${test.file}${test.line ? `:${test.line}` : ''}${test.project ? ` [${test.project}]` : ''}`;
      console.log(`  ${test.failed} of ${count(test.attempts, 'attempt')} failed: ${test.title}\n    ${where}`);
    }
  }
}

function measure(feature, title, { repeat = '20', workers, project, json }) {
  const number = (name, text, most) => {
    if (!/^[1-9]\d*$/.test(text) || Number(text) > most) stop(`--${name} must be a number from 1 to ${most}`);
    return Number(text);
  };
  const runs = number('repeat', repeat, 200);
  const parallel = workers === undefined ? null : number('workers', workers, 16);
  const test = testFor(featureSpec(feature), title);
  const name = test.only ?? test.title;
  const run = runTest({ ...test, title: name }, { project, repeat: runs, workers: parallel, trace: true });
  const ran = run.results.filter(item => item.status !== 'skipped');
  if (ran.length === 0) stop('every run was skipped');
  const failed = ran.filter(item => item.status !== 'expected').length;
  const groups = failed === 0 ? [] : classifyReport(run.json);
  if (json) {
    const result = { version: 1, title: name, file: test.file, project: run.project, workers: parallel };
    console.log(JSON.stringify({ ...result, runs: ran.length, failed, groups }, null, 2));
  } else {
    const load = parallel ? `, ${count(parallel, 'worker')}` : '';
    console.log(
      `${failed} of ${count(ran.length, 'run')} failed (${Math.round((failed / ran.length) * 100)}%${load}): ${name}`,
    );
    printGroups(groups);
  }
  if (failed > 0) process.exitCode = 1;
}

function classify(file = 'test-results/results.json', { json }) {
  const target = path.resolve(ROOT, file);
  const inside = path.relative(ROOT, target);
  if (path.isAbsolute(file) || inside.startsWith('..')) stop('give a report path inside the repository');
  if (!isFile(inside)) stop(`no report at ${file}; run the tests with the json reporter, or give its path`);
  const report = (() => {
    try {
      return JSON.parse(read(inside));
    } catch {
      return null;
    }
  })();
  if (!Array.isArray(report?.suites)) stop(`${file} is not a Playwright JSON report`);
  const groups = classifyReport(report);
  // A run that never started has no failed test, and must not read as a green one.
  const errors = (report.errors ?? []).map(error => plain(error.message ?? '').split('\n')[0]);
  const total = groups.reduce((sum, group) => sum + group.tests.length, 0);
  const passed = readReport(report).filter(row => ['expected', 'flaky'].includes(row.status)).length;
  if (json) {
    console.log(JSON.stringify({ version: 1, report: file, failures: total, passed, errors, groups }, null, 2));
    return;
  }
  console.log(`agentic classify: ${count(total, 'failing test')} in ${count(groups.length, 'group')} (${file})`);
  for (const error of errors) console.log(`\nrun error: ${error}`);
  printGroups(groups);
}

// --- gate ---

function git(args, { optional = false } = {}) {
  const run = spawnSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  if (run.status === 0) return run.stdout;
  return optional ? null : stop(`git ${args[0]} failed: ${run.stderr?.trim() || run.error?.message}`);
}

function changedFiles(base) {
  const commit = git(['rev-parse', '--verify', '--quiet', '--end-of-options', `${base}^{commit}`], { optional: true });
  if (!commit) stop(`'${base}' is not a commit here. In CI, check out the full history (fetch-depth: 0).`);
  const fork = git(['merge-base', commit.trim(), 'HEAD'], { optional: true })?.trim();
  if (!fork) stop(`no common history with '${base}'. In CI, check out the full history (fetch-depth: 0).`);
  // Paths are relative to this folder, which need not be the top of the repository.
  const fields = git(['diff', '--relative', '--name-status', '-z', '-M', fork, '--']).split('\0').filter(Boolean);
  const changes = [];
  while (fields.length > 0) {
    const kind = fields.shift();
    const from = fields.shift();
    const to = /^[RC]/.test(kind) ? fields.shift() : from;
    changes.push({ from: kind === 'A' ? null : from, to: kind === 'D' ? null : to });
  }
  for (const file of git(['ls-files', '--others', '--exclude-standard', '-z']).split('\0').filter(Boolean)) {
    changes.push({ from: null, to: file });
  }
  const old = file => (file ? git(['show', `${fork}:./${file}`], { optional: true }) : null);
  return {
    old,
    changes: changes.map(({ from, to }) => ({
      from,
      path: to ?? from,
      before: () => old(from),
      after: () => (to && isFile(to) ? read(to) : null),
    })),
  };
}

const escapeData = text => text.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
const escapeProperty = text => escapeData(text).replace(/:/g, '%3A').replace(/,/g, '%2C');
const cell = text =>
  text
    .replace(/\s+/g, ' ')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/([\\|`*_[\]@])/g, '\\$1');

function reportToGitHub(findings, heading) {
  // GitHub shows ten warnings a step, so the worst come first and the summary has them all.
  for (const { rule, level, file, line, message } of findings) {
    const at = `file=${escapeProperty(file)}${line ? `,line=${line}` : ''}`;
    console.log(
      `::${level === 'weaker' ? 'warning' : 'notice'} ${at},title=${escapeProperty(rule)}::${escapeData(message)}`,
    );
  }
  if (!process.env.GITHUB_STEP_SUMMARY) return;
  const rows = findings.map(
    item =>
      `| ${item.level} | ${item.rule} | ${cell(item.file)}${item.line ? `:${item.line}` : ''} | ${cell(item.message)} |`,
  );
  const table = rows.length > 0 ? ['', '| Level | Rule | Where | What |', '| --- | --- | --- | --- |', ...rows] : [];
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, ['## Test integrity', '', heading, ...table, ''].join('\n'));
}

/** The parts of the config that decide what the gate and spec:check look at. */
function gateSettings(text) {
  try {
    const { paths: folders, gate: rules, specCheck, project } = JSON.parse(text);
    return { paths: folders, gate: rules, specCheck, repeatEach: project?.repeatEach };
  } catch {
    return {};
  }
}

const findingId = ({ rule, file, message }) =>
  createHash('sha256').update(`${rule}\0${file}\0${message}`).digest('hex').slice(0, 8);

const acceptedFile = id => `${APPROVALS}accepted/${id}.json`;

function runGate({ base, evidence }) {
  const ignored = file => config.specCheck.unclaimedTests.some(prefix => file.startsWith(prefix));
  const roots = [TESTS, asDir(paths.uiSources), asDir(paths.apiSources)];
  const isConfig = file => /^[^/]*config[^/]*\.[cm]?[jt]s$/.test(file);
  const inScope = file =>
    isConfig(file) || (CODE.test(file) && roots.some(root => file.startsWith(root)) && !ignored(file));

  const { changes, old } = changedFiles(base);
  const files = changes
    .filter(change => inScope(change.path))
    .map(change => ({ path: change.path, before: change.before(), after: change.after() }));
  const isApprovals = file => file.startsWith(APPROVALS) && /^[^/]+\.json$/.test(file.slice(APPROVALS.length));
  const features = new Set(
    changes
      .flatMap(change => [change.path, change.from])
      .filter(Boolean)
      .map(file => featureOf(file) ?? (isApprovals(file) ? path.basename(file, '.json') : null))
      .filter(Boolean),
  );
  const specs = { before: [], after: [] };
  for (const feature of features) {
    const file = specPath(paths, feature);
    const records = approvalsFile(feature);
    const was = old(file);
    const common = { file, feature, approvalsFile: records };
    if (was !== null)
      specs.before.push({ ...common, approvals: readApprovals(feature, old(records)), ...readSpec(was) });
    if (isFile(file)) specs.after.push({ ...common, ...featureSpec(feature) });
  }
  const { findings, tests } = compareChange({
    files,
    specs,
    allSpecs: specFiles().map(file => featureSpec(featureOf(file))),
    helper: config.gate.assertionHelper,
    isData: file => file.startsWith(TESTS) && !isTestFile(file) && !/\.(?:spec|test|config)\.[cm]?tsx?$/.test(file),
  });

  if (evidence) {
    for (const test of tests) {
      const named = /^\/\/ spec: (\S+)/.exec(read(test.file))?.[1] ?? '';
      const why = evidenceProblem(readEvidence(evidenceFile(featureOf(named) ?? '', test.title)), test);
      if (why) {
        findings.push({
          rule: 'not-proven',
          level: 'weaker',
          file: test.file,
          line: test.line,
          message: `"${test.title}": ${why}`,
        });
      }
    }
  }

  const configChange = changes.find(change => change.from === CONFIG_FILE);
  const was = gateSettings(configChange?.before() ?? '');
  const now = gateSettings(configChange?.after() ?? '');
  // No settings before means the config is new, so there is nothing to compare.
  const edited = Object.keys(was).filter(key => JSON.stringify(was[key]) !== JSON.stringify(now[key]));
  if (edited.length > 0) {
    const message = `changes what the checks look at: ${edited.join(', ')}`;
    findings.push({ rule: 'gate-config-changed', level: 'weaker', file: CONFIG_FILE, line: null, message });
  }

  // An acceptance counts only in the change that adds it, so the next weakening needs its own.
  const accepted = new Set(changes.filter(change => change.after() !== null).map(change => change.path));
  for (const item of findings) {
    item.id = findingId(item);
    if (item.level === 'weaker' && accepted.has(acceptedFile(item.id))) item.level = 'accepted';
  }
  findings.sort(byLevel);
  const scope = `${files.length} test file${files.length === 1 ? '' : 's'} and ${features.size} spec${features.size === 1 ? '' : 's'} changed since ${base}`;
  return { findings, scope };
}

function accept(id, { base, reason }) {
  const { findings } = runGate({ base, evidence: false });
  const found = findings.find(item => item.id === id);
  if (!found) stop(`the gate reports no finding ${id} against ${base}`);
  if (found.level !== 'weaker') stop(`${id} does not need to be accepted (${found.level})`);
  const { rule, file, message } = found;
  write(acceptedFile(id), `${JSON.stringify({ version: 1, rule, file, message, reason, at: today() }, null, 2)}\n`);
  console.log(`accepted: ${rule} ${file}\n  ${message}\n  ${acceptedFile(id)}`);
}

function gate({ base, evidence, strict, json }) {
  const { findings, scope } = runGate({ base, evidence });
  const weaker = findings.filter(item => item.level === 'weaker').length;
  const accepted = findings.filter(item => item.level === 'accepted').length;
  const review = findings.length - weaker - accepted;
  const heading = `${weaker} weaker, ${review} to review${accepted ? `, ${accepted} accepted` : ''} (${scope}).`;
  if (json) console.log(JSON.stringify({ version: 1, base, weaker, findings }, null, 2));
  else {
    for (const item of findings) {
      console.log(
        `${item.level.padEnd(8)} ${item.rule} [${item.id}]  ${item.file}${item.line ? `:${item.line}` : ''}\n         ${item.message}`,
      );
    }
    console.log(`${findings.length > 0 ? '\n' : ''}agentic gate: ${heading}`);
    if (process.env.GITHUB_ACTIONS === 'true') reportToGitHub(findings, heading);
  }
  if (strict && weaker > 0) {
    if (!json) {
      console.log(
        `\nRestore what was weakened. When the change is right, a person accepts it:\n` +
          `  agentic accept <id> --base ${base} --reason "<why>"`,
      );
    }
    process.exitCode = 1;
  }
}

// --- command line ---

const USAGE = `usage:
  agentic status [feature] [--json]
  agentic show <feature> <scenario>
  agentic approve <feature> <scenario>...
  agentic revoke <feature> <id>...
  agentic hold <feature> <scenario> --reason "<why>"
  agentic release <feature> <scenario>
  agentic prove <feature> <scenario> --red | --green [--project <name>]
  agentic measure <feature> <scenario> [--repeat 20] [--workers <n>] [--project <name>] [--json]
  agentic classify [report.json] [--json]
  agentic gate --base <ref> [--strict] [--evidence] [--json]
  agentic accept <finding> --base <ref> --reason "<why>"
  agentic migrate [--write]
A scenario is an id such as UI-14, or its title in quotes.`;

const { values, positionals } = (() => {
  try {
    return parseArgs({
      allowPositionals: true,
      options: {
        json: { type: 'boolean', default: false },
        red: { type: 'boolean', default: false },
        green: { type: 'boolean', default: false },
        project: { type: 'string' },
        repeat: { type: 'string' },
        workers: { type: 'string' },
        base: { type: 'string' },
        evidence: { type: 'boolean', default: false },
        strict: { type: 'boolean', default: false },
        reason: { type: 'string' },
        write: { type: 'boolean', default: false },
      },
    });
  } catch (error) {
    return stop(`${error.message}\n${USAGE}`);
  }
})();
const [command, feature, ...names] = positionals;
const [title] = names;
if (names.length > 1 && !['approve', 'revoke'].includes(command)) stop(`put the title in quotes\n${USAGE}`);

if (command === 'status' && !title) {
  status(feature ? [feature] : specFiles().map(featureOf), values.json);
} else if (command === 'show' && title) {
  show(feature, title);
} else if (command === 'approve' && title) {
  approve(feature, names);
} else if (command === 'revoke' && title) {
  revoke(feature, names);
} else if (command === 'hold' && title && values.reason?.trim()) {
  hold(feature, title, values.reason);
} else if (command === 'release' && title) {
  hold(feature, title, null);
} else if (command === 'prove' && title && values.red !== values.green) {
  prove(feature, title, values);
} else if (command === 'measure' && title) {
  measure(feature, title, values);
} else if (command === 'classify' && !title) {
  classify(feature, values);
} else if (command === 'gate' && values.base && !feature) {
  gate(values);
} else if (command === 'accept' && feature && !title && values.base && values.reason?.trim()) {
  accept(feature, values);
} else if (command === 'migrate' && !feature) {
  migrate(values.write);
} else {
  stop(`unknown or incomplete command\n${USAGE}`);
}
