#!/usr/bin/env node
/**
 * Context-cost budget: what each plugin adds to every session before anything is invoked.
 *
 *   node scripts/context-budget.mjs            measure each plugin, exit 1 if one is over budget
 *   node scripts/context-budget.mjs --record   also write the measured figures to the budget file
 *
 * The figure is the "Always-on" line of `claude plugin details <plugin>` (skill, agent and
 * command descriptions; hooks cost nothing). It needs the Claude Code CLI, so it is not part
 * of `npm run check`. Budgets and the last recorded figures are in evals/context-budget.json.
 * A plugin missing from that file is measured and reported, never failed.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BUDGET_FILE = path.join(KIT, 'evals', 'context-budget.json');
const record = process.argv.includes('--record');

function claude(args) {
  return execFileSync('claude', args, {
    cwd: KIT,
    encoding: 'utf8',
    timeout: 120_000,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

let version;
try {
  version = claude(['--version']).trim();
} catch {
  console.error('context-budget: the claude CLI is not available; nothing was measured.');
  process.exit(2);
}

const budgets = existsSync(BUDGET_FILE) ? JSON.parse(readFileSync(BUDGET_FILE, 'utf8')) : { plugins: {} };
const plugins = readdirSync(path.join(KIT, 'plugins'), { withFileTypes: true })
  .filter(
    entry => entry.isDirectory() && existsSync(path.join(KIT, 'plugins', entry.name, '.claude-plugin', 'plugin.json')),
  )
  .map(entry => entry.name);

const over = [];
for (const name of plugins) {
  let out;
  try {
    out = claude(['--plugin-dir', path.join('plugins', name), 'plugin', 'details', name]);
  } catch (error) {
    console.error(`${name}: claude plugin details failed: ${error.stderr || error.message}`);
    process.exit(2);
  }
  const match = /Always-on:\s*~?([\d,]+)\s*tok/.exec(out);
  if (!match) {
    console.error(`${name}: no "Always-on" figure in claude plugin details output.`);
    process.exit(2);
  }
  const alwaysOn = Number(match[1].replace(/,/g, ''));
  const entry = budgets.plugins[name] ?? {};
  const budget = entry.budget;
  const previous = entry.alwaysOn;
  const delta =
    typeof previous === 'number'
      ? ` (recorded ${previous}, ${alwaysOn - previous >= 0 ? '+' : ''}${alwaysOn - previous})`
      : '';
  const verdict = typeof budget !== 'number' ? 'no budget' : alwaysOn <= budget ? `within ${budget}` : `OVER ${budget}`;
  console.log(`${name}: always-on ~${alwaysOn} tok${delta}, ${verdict}`);
  if (typeof budget === 'number' && alwaysOn > budget) over.push(name);
  budgets.plugins[name] = { ...entry, alwaysOn };
}

if (record) {
  budgets.recorded = { date: new Date().toISOString().slice(0, 10), claude: version };
  writeFileSync(BUDGET_FILE, `${JSON.stringify(budgets, null, 2)}\n`);
  console.log(`recorded in ${path.relative(KIT, BUDGET_FILE)}`);
}

if (over.length) {
  console.error(
    `Over the always-on budget: ${over.join(', ')}. Shorten a description, or raise the budget on purpose.`,
  );
  process.exit(1);
}
