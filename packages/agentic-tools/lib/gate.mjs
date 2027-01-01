// Compares a change with its base and reports what makes the tests weaker. Pure: the caller
// reads git and the files. See bin/agentic.mjs.
//
// 'weaker': the change lowers what the suite proves. 'review': it may; a person decides.
// A changed expected value is always 'review', because text alone cannot show who is right.
import { constructCounts } from './change-rules.mjs';
import { findAssertions, findConstants, findFunctions, findTests, lineAt, scan } from './source.mjs';
import { approvalState, contract, normalise } from './spec.mjs';

/** How much a matcher pins down: 3 the whole value, 2 a part or a bound, 1 only that something is there. */
const STRENGTH = {
  toBe: 3,
  toEqual: 3,
  toStrictEqual: 3,
  toHaveText: 3,
  toHaveValue: 3,
  toHaveValues: 3,
  toHaveCount: 3,
  toHaveLength: 3,
  toHaveURL: 3,
  toHaveTitle: 3,
  toHaveAttribute: 3,
  toHaveAccessibleName: 3,
  toHaveCSS: 3,
  toContainText: 2,
  toContain: 2,
  toContainEqual: 2,
  toMatch: 2,
  toMatchObject: 2,
  toHaveProperty: 2,
  toHaveClass: 2,
  toContainClass: 2,
  toBeCloseTo: 2,
  toBeGreaterThan: 2,
  toBeGreaterThanOrEqual: 2,
  toBeLessThan: 2,
  toBeLessThanOrEqual: 2,
  toBeVisible: 1,
  toBeAttached: 1,
  toBeTruthy: 1,
  toBeDefined: 1,
  toBeInViewport: 1,
  toBeOK: 1,
};

const isPattern = arg =>
  /^\/|^new RegExp\b|^expect\.(?:any|anything|stringContaining|stringMatching)\b/.test(arg ?? '');

/** Takes matching items out of both lists and returns the pairs. */
function takePairs(left, right, same) {
  const pairs = [];
  for (const item of [...left]) {
    const at = right.findIndex(other => same(item, other));
    if (at === -1) continue;
    pairs.push([item, right[at]]);
    right.splice(at, 1);
    left.splice(left.indexOf(item), 1);
  }
  return pairs;
}

/** What changed between the assertions of one test or function. */
export function compareAssertions(before, after) {
  const was = [...before];
  const now = [...after];
  takePairs(was, now, (a, b) => a.text === b.text);
  const found = [];
  const changed = [
    ...takePairs(was, now, (a, b) => a.subject === b.subject && a.matcher === b.matcher && a.not === b.not),
    ...takePairs(was, now, (a, b) => a.subject === b.subject && a.matcher !== null && b.matcher !== null),
  ];
  for (const [a, b] of changed) {
    const weaker =
      a.not === b.not &&
      ((STRENGTH[a.matcher] ?? 0) > (STRENGTH[b.matcher] ?? Infinity) ||
        (a.matcher === b.matcher && a.matcher !== null && !isPattern(a.args[0]) && isPattern(b.args[0])) ||
        (a.matcher === b.matcher && a.args.length > b.args.length));
    found.push({
      rule: weaker ? 'assertion-loosened' : 'expected-value-changed',
      level: weaker ? 'weaker' : 'review',
      line: b.line,
      message: `${a.text} became ${b.text}`,
    });
  }
  // What is left was removed, unless something new may have taken its place.
  was.forEach((a, i) => {
    const replaced = i < now.length;
    found.push({
      rule: replaced ? 'assertion-replaced' : 'assertion-removed',
      level: replaced ? 'review' : 'weaker',
      line: now[i]?.line ?? null,
      message: replaced ? `${a.text} was replaced by ${now[i].text}` : `${a.text} was removed`,
    });
  });
  return found;
}

/** Everything the gate compares in one TypeScript file. */
function readCode(file, text, helper) {
  const scanned = scan(text);
  const assertions = findAssertions(scanned, helper);
  const inside = ({ start, end }) => assertions.filter(item => item.start >= start && item.end <= end);
  const tests = findTests(scanned).map(test => ({ ...test, file, assertions: inside(test) }));
  const outside = assertions.filter(item => !tests.some(test => item.start >= test.start && item.end <= test.end));
  const functions = new Map();
  const all = findFunctions(scanned);
  for (const fn of all) if (!functions.has(fn.name)) functions.set(fn.name, { line: null, assertions: [] });
  for (const item of outside) {
    const owner = all
      .filter(fn => item.start > fn.start && item.end <= fn.end)
      .sort((a, b) => a.end - a.start - (b.end - b.start))[0];
    if (owner) functions.get(owner.name).assertions.push(item);
  }
  for (const fn of all) functions.get(fn.name).line ??= lineAt(text, fn.start);
  return { file, tests, functions, constants: findConstants(scanned), code: scanned.code };
}

const TIMEOUT = /\b(?:timeout\s*:\s*|setTimeout\(\s*)(\d[\d_]*)/g;
const timeouts = code => [...code.matchAll(TIMEOUT)].map(match => Number(match[1].replace(/_/g, '')));

function compareFile(was, now, { isNew, isData }) {
  const found = [];
  const add = (rule, level, line, message) => found.push({ rule, level, file: now.file, line, message });

  const before = constructCounts(was.code);
  for (const [name, { count, index }] of Object.entries(constructCounts(now.code))) {
    if (count <= before[name].count) continue;
    // With an older one in the file, the text alone does not say which is new.
    add('hides-a-failure', 'weaker', before[name].count === 0 ? lineAt(now.code, index) : null, `adds ${name}`);
  }

  const old = timeouts(was.code);
  const fresh = timeouts(now.code);
  takePairs(old, fresh, (a, b) => a === b);
  for (const value of fresh) {
    const smaller = old.find(other => other < value);
    if (smaller !== undefined) add('timeout-raised', 'weaker', null, `a timeout went from ${smaller} to ${value} ms`);
    else if (!isNew && old.length === 0) add('timeout-added', 'review', null, `adds a timeout of ${value} ms`);
  }

  for (const [name, fn] of now.functions) {
    const previous = was.functions.get(name);
    if (!previous) continue;
    for (const item of compareAssertions(previous.assertions, fn.assertions)) {
      add(item.rule, item.level, item.line ?? fn.line, `${name}(): ${item.message}`);
    }
  }

  if (isData) {
    for (const constant of now.constants) {
      const previous = was.constants.find(other => other.name === constant.name);
      if (!previous) continue;
      const gone = [...previous.values];
      const added = [...constant.values];
      takePairs(gone, added, (a, b) => a === b);
      if (gone.length > 0) {
        const to = added.length > 0 ? added.join(', ') : 'nothing';
        add('expected-data-changed', 'review', constant.line, `${constant.name}: ${gone.join(', ')} became ${to}`);
      }
    }
  }
  return found;
}

/** before and after: { file, feature, approvals, ...parsed spec } for each feature that changed. */
function compareSpecs(before, after) {
  const found = [];
  const add = (rule, level, file, line, message) => found.push({ rule, level, file, line, message });
  for (const was of before) {
    const now = after.find(spec => spec.feature === was.feature) ?? {
      ...{ file: was.file, feature: was.feature, blocks: [], titles: [], approvals: {}, parked: '', withdrawn: '' },
    };
    const listed = new Set(was.titles.map(normalise));
    for (const block of was.blocks) {
      const key = normalise(block.title);
      const record = was.approvals[block.id];
      // A proposal nobody approved and no test uses may change freely.
      if (!record && !listed.has(key)) continue;
      const kept = now.blocks.find(other => block.id && other.id === block.id);
      const match = kept ?? now.blocks.find(other => normalise(other.title) === key);
      const name = `${block.id ? `${block.id} ` : ''}"${block.title}"`;
      if (!match) {
        const open = record && now.approvals[block.id];
        const why = open ? 'but its approval is still recorded' : 'with its approval, if it had one';
        add('block-removed', open ? 'weaker' : 'review', now.file, null, `scenario removed, ${why}: ${name}`);
        continue;
      }
      const wanted = contract(match);
      const fields = Object.entries(contract(block)).filter(([field, text]) => text !== wanted[field]);
      if (fields.length === 0) continue;
      const approved = approvalState(match, now.approvals) === 'approved';
      const changed = fields.map(([field]) => field).join(', ');
      const state = approved ? 'and approved again' : 'and not approved since';
      add(
        'block-changed',
        approved ? 'review' : 'weaker',
        now.file,
        match.line,
        `${changed} changed ${state}: ${name}`,
      );
    }
  }
  for (const now of after) {
    const was = before.find(spec => spec.feature === now.feature)?.approvals ?? {};
    const fresh = Object.keys(now.approvals).filter(id => was[id]?.hash !== now.approvals[id].hash);
    const gone = Object.keys(was).filter(id => !now.approvals[id]);
    const list = `${now.feature}: `;
    if (fresh.length > 0)
      add('approval-added', 'review', now.approvalsFile, null, `${list}approved ${fresh.join(', ')}`);
    if (gone.length > 0)
      add('approval-removed', 'review', now.approvalsFile, null, `${list}revoked ${gone.join(', ')}`);
  }
  return found;
}

/** The worst first, then by place. */
export function byLevel(a, b) {
  const order = ['weaker', 'accepted', 'review'];
  if (a.level !== b.level) return order.indexOf(a.level) - order.indexOf(b.level);
  return a.file.localeCompare(b.file) || (a.line ?? 0) - (b.line ?? 0);
}

/**
 * files: [{ path, before, after }] for changed TypeScript files; null text means absent.
 * specs: { before, after } parsed specs of the features whose spec or approvals changed.
 * allSpecs: every parsed spec after the change, with its approvals.
 * Returns { findings, tests }: `tests` are the new and changed tests, for the evidence check.
 */
export function compareChange({ files, specs, allSpecs, helper, isData = () => false }) {
  const findings = compareSpecs(specs.before, specs.after);
  const was = files.filter(f => f.before !== null).map(f => readCode(f.path, f.before, helper));
  const now = files.filter(f => f.after !== null).map(f => readCode(f.path, f.after, helper));

  for (const file of now) {
    const previous = was.find(other => other.file === file.file);
    const options = { isNew: !previous, isData: isData(file.file) };
    findings.push(...compareFile(previous ?? readCode(file.file, '', helper), file, options));
  }

  const oldTests = was.flatMap(file => file.tests);
  const newTests = now.flatMap(file => file.tests);
  const title = test => normalise(test.title);
  const pairs = [
    ...takePairs(oldTests, newTests, (a, b) => title(a) === title(b) && a.file === b.file),
    ...takePairs(oldTests, newTests, (a, b) => title(a) === title(b)),
    // The same body under another title is a rename.
    ...takePairs(oldTests, newTests, (a, b) => a.hash === b.hash),
  ];

  for (const [before, after] of pairs) {
    for (const item of compareAssertions(before.assertions, after.assertions)) {
      findings.push({
        rule: item.rule,
        level: item.level,
        file: after.file,
        line: item.line ?? after.line,
        message: `"${after.title}": ${item.message}`,
      });
    }
  }

  // A title may be listed, or only be a planned block that is not held or rejected.
  const listed = new Set(
    allSpecs.flatMap(spec => [
      ...spec.titles.map(normalise),
      ...spec.blocks.map(block => normalise(block.title)).filter(key => !spec.parked.includes(key)),
    ]),
  );
  for (const test of oldTests) {
    const still = listed.has(title(test));
    findings.push({
      rule: 'test-removed',
      level: still ? 'weaker' : 'review',
      file: test.file,
      line: null,
      message: `test removed${still ? ', but its spec still lists it' : ' with its spec title'}: "${test.title}"`,
    });
  }

  const blocks = new Map(
    allSpecs.flatMap(spec =>
      spec.blocks.map(block => [normalise(block.title), { ...block, approval: approvalState(block, spec.approvals) }]),
    ),
  );
  const touched = [
    ...newTests.map(test => ({ test, isNew: true })),
    ...pairs.filter(([a, b]) => a.hash !== b.hash).map(([, test]) => ({ test, isNew: false })),
  ];
  const unapproved = new Map();
  for (const { test, isNew } of touched) {
    const block = blocks.get(title(test));
    const add = (rule, level, line, message) => findings.push({ rule, level, file: test.file, line, message });
    if (test.assertions.length === 0) {
      add('no-assertion', 'weaker', test.line, `test asserts nothing: "${test.title}"`);
    } else if (block) {
      const expected = new Set(block.expected.map(normalise));
      for (const step of test.steps.filter(item => expected.has(normalise(item.title)))) {
        if (test.assertions.some(item => item.start >= step.start && item.end <= step.end)) continue;
        add('step-without-assertion', 'review', step.line, `no assertion found in the step "${step.title}"`);
      }
    }
    if (isNew && block?.approval !== 'approved')
      unapproved.set(test.file, [...(unapproved.get(test.file) ?? []), test]);
  }
  // One finding a file, or a large new feature would bury the rest.
  for (const [file, tests] of unapproved) {
    findings.push({
      rule: 'unapproved-test',
      level: 'weaker',
      file,
      line: tests[0].line,
      message: `new tests with no approved scenario: ${tests.map(test => `"${test.title}"`).join('; ')}`,
    });
  }

  // An assertion that went into a new helper was moved. Whether the test calls it needs a reader.
  const known = new Set(was.flatMap(file => [...file.functions.keys()]));
  const helpers = now.flatMap(file => [...file.functions].filter(([name]) => !known.has(name)));
  const moved = new Map(helpers.flatMap(([name, fn]) => fn.assertions.map(item => [item.text, name])));
  for (const item of findings) {
    const to =
      item.rule === 'assertion-removed' && [...moved].find(([text]) => item.message.includes(`${text} was removed`));
    if (!to) continue;
    Object.assign(item, {
      rule: 'assertion-moved',
      level: 'review',
      message: `${item.message} here; ${to[1]}() has it`,
    });
  }

  return { findings, tests: touched.map(({ test }) => test) };
}
