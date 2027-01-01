#!/usr/bin/env node
/**
 * The kit must not name any one team's product, data, environments or skills.
 * Team-specific values belong in that team's agentic.config.json and overlay skills.
 *
 *   node scripts/check-terms.mjs   exit 1 and list every hit
 *
 * Extend TERMS when a new consumer's vocabulary could leak in. A line that must
 * mention a term on purpose ends with the comment `kit-terms: allow`.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SELF = fileURLToPath(import.meta.url);
const TEXT = /\.(md|mjs|js|json|ya?ml|txt)$/;
const SKIP_DIRS = new Set(['node_modules', '.git', '.browser']);

/** [label, pattern]. Patterns are case-insensitive unless the label says otherwise. */
const TERMS = [
  ['downstream product name', /\bbjj|bjjeire|\béire\b/i],
  ['downstream domain', /\bgyms?\b|\bcompetitions?\b|\bmerch\b|\bopen mats?\b|\bcount(y|ies)\b/i],
  ['downstream seed data', /blackwater|liffey|SEEDED_(GYM|COMPETITION)_|SEEDED_PRODUCT_FOUNDERS/i],
  ['team overlay skill name', /\bsuite-(conventions|environments)\b/i],
  ['team helper or file', /\bgotoRoute\b|\bgotoAppShell\b|\bseeded\.ts\b|invalid-values\.ts/],
  ['team endpoint', /\/featureflag\b/i],
  ['team environment', /\bminikube\b|\bAKS\b|cloudflare access|europe\/dublin/i],
  ['team tier names (use {acceptanceTier} or "lower tier")', /\bT[0-6]\b(?!\w)/],
];

function* files(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    // Local `claude plugin eval` reports: gitignored, and they hold this machine's paths.
    if (entry.name === 'results' && path.basename(dir) === 'evals') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* files(full);
    else if (entry.isFile() && TEXT.test(entry.name) && full !== SELF) yield full;
  }
}

/**
 * Optional integrations live in their own plugins. The core plugin, the adapters and the
 * tools must work with every integration removed, so they may not name one.
 */
const CORE_ONLY_TERMS = [
  ['optional integration named in core (use {integrations})', /squash|trace-correlat|\btempo\b/i],
  ['practice pack named in core (use {scenarioStyle} or {specSource})', /playwright-bdd|pw-agentic-bdd|pw-agentic-specs|speckit-spec-source|openspec-spec-source|pw-agentic-quality|visual-testing|accessibility-testing/],
  ['issue tracker named in core (say "requirement id" or "the tracker")', /\bGitLab\b|\bJira\b/],
];
const FILE_NAME_TERMS = [
  ['one suite\'s test file names (say "test file"; specCheck.testFile names them)', /\.(ui|api)\.acceptance\b/],
];
const CORE_PATHS = [`plugins${path.sep}pw-agentic-core${path.sep}`, `adapters${path.sep}`, `packages${path.sep}`];

const hits = [];
for (const file of files(KIT)) {
  const lines = readFileSync(file, 'utf8').split('\n');
  const rel = path.relative(KIT, file);
  const terms = [
    ...TERMS,
    ...(CORE_PATHS.some(prefix => rel.startsWith(prefix)) ? CORE_ONLY_TERMS : []),
    // A sample suite in the evals or the unit tests is a team of its own, and may use any name.
    ...(/(^|[\\/])(evals|tests)[\\/]/.test(rel) || rel === 'CHANGELOG.md' ? [] : FILE_NAME_TERMS),
  ];
  lines.forEach((line, i) => {
    if (line.includes('kit-terms: allow')) return;
    for (const [label, pattern] of terms) {
      const match = pattern.exec(line);
      if (match) hits.push(`${path.relative(KIT, file)}:${i + 1}  ${label}: "${match[0]}"`);
    }
  });
}

if (hits.length) {
  console.error(`check-terms: ${hits.length} team-specific term${hits.length === 1 ? '' : 's'} in the kit:\n`);
  console.error(hits.join('\n'));
  process.exit(1);
}
console.log('check-terms: no team-specific terms in the kit.');
