#!/usr/bin/env node
/**
 * spec:check — the living spec and the tests must agree.
 *
 * For every `specs/features/<name>.md`, the numbered titles under `## Scenarios`
 * must equal the `test(...)` titles in the slice the spec names on its `**Slice**:`
 * line (the first backticked path under paths.tests, a directory or a file). Every
 * `*.spec.ts` under paths.tests must be claimed by exactly one spec, and must start with
 * `// spec: specs/features/<name>.md` (Playwright's test-agent convention) naming it.
 *
 * Every `####` block under `## Planned` must have `Covers:` (one or more requirement
 * ids, or `none`) and `Oracle:`. An id is `#142` or `group/project#142` by default;
 * specCheck.requirementId sets another pattern (for example `[A-Z][A-Z0-9]+-\d+`).
 * An expected-result bullet that is an action by one of specCheck.actors fails (an empty
 * list turns this off). When a block and a test share a title, the block's steps then
 * expected results must equal that test's `test.step` titles, unless
 * specCheck.stepAgreement is `off`. Numbered
 * scenarios with no block are grandfathered. A spec whose scenarios are all still
 * under Planned (no numbered titles, and no *.spec.ts in the slice yet) is allowed:
 * the title is listed in the same change as its test.
 *
 * Placeholders: a `${expr}` in a test and a `<word>` in a spec are both read as one
 * placeholder, so `for ${label} "${value}"` matches `for <param> "<value>"`.
 * Trailing `(\`@smoke\`)` tags and `· #142` coverage notes on a spec line are ignored.
 *
 *   npm run spec:check                 # every spec
 *   npm run spec:check -- --feature orders
 *   npm run spec:check -- --coverage specs/coverage.json
 *   npm run spec:check -- --no-coverage
 *
 * When specCheck.coverage is set, or --coverage is passed, the run writes a JSON map of
 * requirement to scenario to test, including gaps. --feature filters the problem report
 * only: the file still lists every feature. The file is written even when this check
 * fails. A scenario with no test is a gap in that file; it is not a new failure here.
 * A requirement owned by the app repository is recorded and is not a gap.
 * Exit 1 on any drift. Extra positional arguments (lint-staged passes file names) are ignored.
 */
import fs from 'node:fs';
import path from 'node:path';
import { loadConfig } from '../lib/agentic-config.mjs';

const ROOT = process.cwd();
// Folders come from agentic.config.json (paths.featureSpecs, paths.tests, specCheck.unclaimedTests).
const { config } = loadConfig(ROOT);
const SPECS_REL = config.paths.featureSpecs.replace(/\/+$/, '');
const TESTS_REL = config.paths.tests.replace(/\/+$/, '');
const TEMPLATES_README = `${config.paths.specTemplates.replace(/\/+$/, '')}/README.md`;
const SPECS_DIR = path.join(ROOT, SPECS_REL);
const TESTS_DIR = path.join(ROOT, TESTS_REL);
const UNCLAIMED_OK = config.specCheck.unclaimedTests;
const CUSTOM_ID = config.specCheck.requirementId;
const ONE_COVER = CUSTOM_ID ? new RegExp(`(?:${CUSTOM_ID})`) : /(?:#\d+|(?:[\w.-]+\/)*[\w.-]+#\d+)/;
const COVERS = new RegExp(`^(?:${ONE_COVER.source})(?:\\s*,\\s*${ONE_COVER.source})*$|^none\\b`);
const ACTORS = config.specCheck.actors.map(actor => actor.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
const ACTION = ACTORS.length
  ? new RegExp(
      `^(?:And|Then|But) the (?:${ACTORS.join('|')}) (?:goes|searches|filters|chooses|switches|retries|reloads|clears|opens|follows|reads)\\b`,
    )
  : null;
const SLICE = new RegExp(`\`(${TESTS_REL.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/[^\`]+)\``);
const STEP_AGREEMENT = config.specCheck.stepAgreement;

const args = process.argv.slice(2);
let onlyFeature = null;
let coverageFlag = undefined;
for (let i = 0; i < args.length; i++) {
  const arg = args[i];
  if (arg === '--feature') {
    onlyFeature = args[++i];
    if (!onlyFeature || onlyFeature.startsWith('--')) {
      console.error('spec:check: --feature requires a feature name');
      process.exit(1);
    }
  } else if (arg === '--coverage') {
    const value = args[++i];
    if (!value || value.startsWith('--')) {
      console.error('spec:check: --coverage requires a path');
      process.exit(1);
    }
    if (coverageFlag === null) {
      console.error('spec:check: pass either --coverage or --no-coverage');
      process.exit(1);
    }
    coverageFlag = value;
  } else if (arg === '--no-coverage') {
    if (coverageFlag) {
      console.error('spec:check: pass either --coverage or --no-coverage');
      process.exit(1);
    }
    coverageFlag = null;
  }
}

function coveragePath() {
  if (coverageFlag === null) return null;
  const relPath = coverageFlag ?? config.specCheck.coverage ?? null;
  if (relPath == null || relPath === '') return null;
  const normalized = String(relPath).split('\\').join('/');
  if (path.isAbsolute(String(relPath)) || normalized.split('/').includes('..')) {
    console.error(`spec:check: coverage path must stay inside the repository: ${relPath}`);
    process.exit(1);
  }
  return normalized;
}

const COVERAGE_REL = coveragePath();

const normalise = title =>
  title
    .replace(/`/g, '')
    .replace(/\$\{[^}]*\}/g, '<x>')
    .replace(/<[^>]+>/g, '<x>')
    .replace(/["']<x>["']/g, '<x>')
    .replace(/\s+/g, ' ')
    .trim();

const walkSpecFiles = dir =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return walkSpecFiles(full);
    return entry.name.endsWith('.spec.ts') ? [full] : [];
  });

const rel = file => path.relative(ROOT, file).split(path.sep).join('/');

function sectionBody(md, heading) {
  const start = md.search(new RegExp(`^## ${heading}\\b.*$`, 'm'));
  if (start === -1) return '';
  const after = md.slice(md.indexOf('\n', start) + 1);
  const next = after.search(/^## /m);
  return next === -1 ? after : after.slice(0, next);
}

function requirementIds(text) {
  if (CUSTOM_ID) return [...new Set([...text.matchAll(new RegExp(CUSTOM_ID, 'g'))].map(match => match[0]))];
  const ids = [];
  let rest = text;
  const range = /#(\d+)\s*[–—-]\s*#(\d+)/;
  for (;;) {
    const match = range.exec(rest);
    if (!match) break;
    const start = Number(match[1]);
    const end = Number(match[2]);
    if (end >= start && end - start <= 40) {
      for (let n = start; n <= end; n++) ids.push(`#${n}`);
    } else {
      ids.push(`#${start}`, `#${end}`);
    }
    rest = rest.slice(0, match.index) + rest.slice(match.index + match[0].length);
  }
  for (const match of rest.matchAll(/#\d+/g)) ids.push(match[0]);
  return [...new Set(ids)];
}

function isElsewhere(ownedBy) {
  return /\b(?:app repo|application repository)\b/i.test(ownedBy);
}

function compareIds(a, b) {
  if (a === 'none') return b === 'none' ? 0 : 1;
  if (b === 'none') return -1;
  const left = /^#(\d+)$/.exec(a);
  const right = /^#(\d+)$/.exec(b);
  if (left && right) return Number(left[1]) - Number(right[1]);
  if (left) return -1;
  if (right) return 1;
  return a.localeCompare(b);
}

function scenarioEntries(md) {
  const section = sectionBody(md, 'Scenarios');
  const entries = [];
  for (const line of section.split('\n')) {
    const match = line.match(/^\d+\.\s+(.+)$/);
    if (!match) continue;
    const raw = match[1];
    const note = raw.match(/\s*·\s*(.*)$/)?.[1] ?? '';
    entries.push({
      title: raw
        .replace(/\s*\(`@[^)]*\)/g, '')
        .replace(/\s*·.*$/, '')
        .trim(),
      ids: requirementIds(note),
    });
  }
  return entries;
}

function coverageRows(md) {
  const rows = [];
  for (const line of sectionBody(md, 'Coverage').split('\n')) {
    if (!line.trim().startsWith('|')) continue;
    const cells = line
      .split('|')
      .slice(1, -1)
      .map(cell => cell.trim().replace(/`/g, ''));
    if (cells.length < 2) continue;
    const ids = requirementIds(cells[0] ?? '');
    if (ids.length === 0) continue;
    const ownedBy = cells[1] ?? '';
    rows.push({ ids, ownedBy, elsewhere: isElsewhere(ownedBy) });
  }
  return rows;
}

function plannedBlocks(md) {
  const section = sectionBody(md, 'Planned');
  return section
    .split(/^#### /m)
    .slice(1)
    .map(chunk => {
      const breakAt = chunk.indexOf('\n');
      const title = (breakAt === -1 ? chunk : chunk.slice(0, breakAt)).trim();
      const body = breakAt === -1 ? '' : chunk.slice(breakAt + 1);
      const covers =
        body
          .match(/^- Covers:\s*(.*)$/m)?.[1]
          ?.trim()
          .replace(/`/g, '') ?? null;
      const oracle = body.match(/^- Oracle:\s*(.*)$/m)?.[1]?.trim() ?? null;
      const steps = [...(body.split(/^- Expected results:\s*$/m)[0] ?? '').matchAll(/^\s+\d+\.\s+(.+)$/gm)].map(m =>
        m[1].trim(),
      );
      const expectedSection = body.split(/^- Expected results:\s*$/m)[1]?.split(/^- [A-Za-z]/m)[0] ?? '';
      const expected = [...expectedSection.matchAll(/^\s+- (.+)$/gm)].map(m => m[1].trim());
      const status = body.match(/^- Status:\s*(\S+)/m)?.[1] ?? null;
      const coverIds = covers && !/^none\b/i.test(covers) ? requirementIds(covers) : [];
      return { title, covers, oracle, steps, expected, status, coverIds };
    });
}

function readSpec(file) {
  const md = fs.readFileSync(file, 'utf8');
  const sliceLine = md.match(/^\*\*Slice\*\*:(.*)$/m);
  const slice = sliceLine?.[1].match(SLICE)?.[1] ?? null;
  const numbered = scenarioEntries(md);
  return {
    slice,
    titles: numbered.map(entry => entry.title),
    blocks: plannedBlocks(md),
    rows: coverageRows(md),
    numbered,
  };
}

function coverageRecord(name, specFile, parsed, tests) {
  const byId = new Map();
  for (const row of parsed.rows) {
    for (const id of row.ids) {
      if (!byId.has(id)) byId.set(id, { id, ownedBy: row.ownedBy, elsewhere: row.elsewhere, scenarios: [] });
    }
  }

  const items = new Map();
  for (const entry of parsed.numbered) {
    items.set(normalise(entry.title), {
      title: entry.title,
      ids: [...entry.ids],
      status: null,
      hasNumbered: true,
    });
  }
  for (const block of parsed.blocks) {
    const key = normalise(block.title);
    const existing = items.get(key);
    if (existing) {
      existing.status = block.status;
      for (const id of block.coverIds) if (!existing.ids.includes(id)) existing.ids.push(id);
    } else {
      items.set(key, {
        title: block.title,
        ids: [...block.coverIds],
        status: block.status,
        hasNumbered: false,
      });
    }
  }

  const testsByTitle = new Map();
  for (const test of tests) {
    const key = normalise(test.title);
    if (!testsByTitle.has(key)) testsByTitle.set(key, test.file);
  }

  const scenarioGaps = [];
  for (const item of items.values()) {
    const testFile = testsByTitle.get(normalise(item.title)) ?? null;
    const state = testFile
      ? 'tested'
      : item.hasNumbered
        ? 'numbered-without-test'
        : item.status === 'approved'
          ? 'approved'
          : 'planned';
    const ids = item.ids.length > 0 ? item.ids : ['none'];
    const scenario = { title: item.title, state, test: testFile };
    for (const id of ids) {
      if (!byId.has(id)) byId.set(id, { id, ownedBy: null, elsewhere: false, scenarios: [] });
      byId.get(id).scenarios.push(scenario);
    }
    if (state !== 'tested') {
      scenarioGaps.push({
        kind: 'scenario-without-test',
        title: item.title,
        state,
        requirements: [...ids].sort(compareIds),
      });
    }
  }

  const requirementGaps = [];
  for (const requirement of byId.values()) {
    requirement.scenarios.sort((a, b) => a.title.localeCompare(b.title));
    if (requirement.id !== 'none' && !requirement.elsewhere && requirement.scenarios.length === 0) {
      requirementGaps.push({
        kind: 'requirement-without-scenario',
        requirement: requirement.id,
        ownedBy: requirement.ownedBy,
      });
    }
  }

  const testGaps = [];
  for (const test of tests) {
    if (!items.has(normalise(test.title))) {
      testGaps.push({ kind: 'test-without-scenario', title: test.title, test: test.file });
    }
  }

  const kinds = ['requirement-without-scenario', 'scenario-without-test', 'test-without-scenario'];
  const gaps = [...requirementGaps, ...scenarioGaps, ...testGaps].sort((a, b) => {
    const byKind = kinds.indexOf(a.kind) - kinds.indexOf(b.kind);
    if (byKind !== 0) return byKind;
    const left = a.requirement ?? a.requirements?.[0] ?? '';
    const right = b.requirement ?? b.requirements?.[0] ?? '';
    const byIdOrder = compareIds(left, right);
    if (byIdOrder !== 0) return byIdOrder;
    return (a.title ?? '').localeCompare(b.title ?? '');
  });

  return {
    feature: name,
    spec: rel(specFile),
    slice: parsed.slice,
    requirements: [...byId.values()].sort((a, b) => compareIds(a.id, b.id)),
    gaps,
  };
}

function sliceFiles(slice) {
  if (!slice) return [];
  const sliceAbs = path.join(ROOT, slice);
  if (!fs.existsSync(sliceAbs)) return [];
  if (fs.statSync(sliceAbs).isDirectory()) {
    const prefix = slice.replace(/\/?$/, '/');
    return allTestFiles.filter(file => rel(file).startsWith(prefix));
  }
  return [sliceAbs];
}

function readTests(files) {
  const tests = [];
  const dynamic = [];
  for (const file of files) {
    const src = fs.readFileSync(file, 'utf8');
    const headers = [...src.matchAll(/(?<![.\w])test\(\s*(['"`])([\s\S]+?)\1/g)];
    for (let i = 0; i < headers.length; i++) {
      const header = headers[i];
      const end = i + 1 < headers.length ? headers[i + 1].index : src.length;
      const body = src.slice(header.index + header[0].length, end);
      const steps = [...body.matchAll(/test\.step\(\s*(['"`])([\s\S]+?)\1/g)].map(m =>
        m[2].replace(/\s+/g, ' ').trim(),
      );
      tests.push({ title: header[2].replace(/\s+/g, ' ').trim(), steps, file: rel(file) });
    }
    for (const m of src.matchAll(/(?<![.\w])test\(\s*([A-Za-z_$][\w$.]*)\s*,/g)) {
      dynamic.push(`${rel(file)}: test(${m[1]}, …)`);
    }
  }
  return { tests, dynamic };
}

function blockProblems(blocks, tests) {
  const problems = [];
  const seen = new Set();
  const byTitle = new Map(tests.map(test => [normalise(test.title), test]));
  for (const block of blocks) {
    const key = normalise(block.title);
    if (seen.has(key)) problems.push(`planned block listed twice: "${block.title}"`);
    seen.add(key);
    if (!block.covers) problems.push(`planned block has no Covers: "${block.title}"`);
    else if (!COVERS.test(block.covers))
      problems.push(`Covers must be requirement ids or none: "${block.title}" (${block.covers})`);
    if (!block.oracle) problems.push(`planned block has no Oracle: "${block.title}"`);
    for (const line of block.expected) {
      if (ACTION?.test(line))
        problems.push(`expected result is an action, so it belongs in Steps: "${block.title}" — ${line}`);
    }
    const test = byTitle.get(key);
    if (!test || STEP_AGREEMENT === 'off') continue;
    const wanted = [...block.steps, ...block.expected];
    const got = test.steps;
    const same =
      wanted.length === got.length && wanted.every((line, index) => normalise(line) === normalise(got[index]));
    if (!same) {
      problems.push(
        `steps differ from ${test.file}: "${block.title}"\n      spec: ${wanted.join(' | ') || '(none)'}\n      test: ${got.join(' | ') || '(none)'}`,
      );
    }
  }
  return problems;
}

const allSpecFiles = fs
  .readdirSync(SPECS_DIR)
  .filter(f => f.endsWith('.md'))
  .map(f => path.join(SPECS_DIR, f));

if (onlyFeature && !allSpecFiles.some(file => path.basename(file) === `${onlyFeature}.md`)) {
  console.error(`spec:check: no spec file ${SPECS_REL}/${onlyFeature}.md`);
  process.exit(1);
}

const allTestFiles = walkSpecFiles(TESTS_DIR);
const claimed = new Map();
const coverageRecords = [];
let failures = 0;

for (const specFile of allSpecFiles) {
  const name = path.basename(specFile, '.md');
  const parsed = readSpec(specFile);
  const { slice, titles: specTitles, blocks } = parsed;
  const files = sliceFiles(slice);
  const { tests, dynamic } = readTests(files);
  coverageRecords.push(coverageRecord(name, specFile, parsed, tests));
  if (onlyFeature && name !== onlyFeature) continue;

  const problems = [];

  if (!slice) {
    problems.push(`no \`**Slice**:\` line with a \`${TESTS_REL}/...\` path`);
  } else {
    if (files.length === 0 && specTitles.length > 0) {
      problems.push(`slice \`${slice}\` has no *.spec.ts files`);
    }
    for (const f of files) {
      const owner = claimed.get(f);
      if (owner && owner !== name) problems.push(`${rel(f)} is also claimed by ${SPECS_REL}/${owner}.md`);
      claimed.set(f, name);
      const firstLine = fs.readFileSync(f, 'utf8').split('\n', 1)[0];
      const expected = `// spec: ${SPECS_REL}/${name}.md`;
      if (firstLine.trim() !== expected)
        problems.push(`${rel(f)} must start with \`${expected}\` (found: ${firstLine.trim() || 'empty line'})`);
    }

    for (const d of dynamic) problems.push(`title is a variable, so it cannot be checked: ${d}`);

    const specSet = new Map();
    for (const t of specTitles) {
      const key = normalise(t);
      if (specSet.has(key)) problems.push(`listed twice in the spec: "${t}"`);
      specSet.set(key, t);
    }

    const testSet = new Map();
    for (const t of tests) {
      const key = normalise(t.title);
      if (testSet.has(key)) problems.push(`listed twice in tests (${t.file}): "${t.title}"`);
      testSet.set(key, t.title);
    }

    for (const [key, title] of testSet) {
      if (!specSet.has(key)) problems.push(`test has no spec title: "${title}"`);
    }
    for (const [key, title] of specSet) {
      if (!testSet.has(key)) problems.push(`spec title has no test: "${title}"`);
    }
    problems.push(...blockProblems(blocks, tests));
  }

  if (problems.length === 0) {
    console.log(`✓ ${name}: ${specTitles.length} scenarios match ${slice}`);
  } else {
    failures += problems.length;
    console.log(`✗ ${SPECS_REL}/${name}.md`);
    for (const p of problems) console.log(`    ${p}`);
  }
}

if (!onlyFeature) {
  const unclaimed = allTestFiles
    .map(rel)
    .filter(f => !claimed.has(path.join(ROOT, f)) && !UNCLAIMED_OK.some(prefix => f.startsWith(prefix)));
  if (unclaimed.length > 0) {
    failures += unclaimed.length;
    console.log(`✗ spec files no spec claims (add a \`**Slice**:\` line to a spec in ${SPECS_REL}/):`);
    for (const f of unclaimed) console.log(`    ${f}`);
  }
}

if (COVERAGE_REL) {
  const document = {
    version: 1,
    features: coverageRecords.sort((a, b) => a.feature.localeCompare(b.feature)),
  };
  const target = path.join(ROOT, COVERAGE_REL);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, `${JSON.stringify(document, null, 2)}\n`);
  const count = document.features.length;
  console.log(`\nspec:check: wrote ${COVERAGE_REL} (${count} feature${count === 1 ? '' : 's'}).`);
}

if (failures > 0) {
  console.log(`\nspec:check: ${failures} problem${failures === 1 ? '' : 's'}. See ${TEMPLATES_README}.`);
  process.exit(1);
}
console.log('\nspec:check: specs and tests agree.');
