#!/usr/bin/env node
// PreCompact: preserve agentic acceptance-testing state in the compaction summary.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { defaultConfig, loadConfig } from '../../lib/agentic-config.mjs';

let input = {};
try {
  input = JSON.parse(readFileSync(0, 'utf8'));
} catch {
  /* use cwd fallback */
}
const root = path.resolve(process.env.CLAUDE_PROJECT_DIR ?? input.cwd ?? process.cwd());
let ledgerRel;
try {
  ledgerRel = loadConfig(root).config.paths.workflowLedger;
} catch {
  ledgerRel = defaultConfig().paths.workflowLedger;
}
const ledgerPath = path.join(root, ledgerRel);

const instructions = [
  'Preserve the active Playwright acceptance-testing workflow accurately. Do not treat a generated test as an executed test.',
  "Retain: feature slug and objective; exact approved scenario blocks; current orchestrator stage; each agent's status; changed file paths; commands actually executed and their results; report/trace locations; application/specification disagreements; flaky or blocked cases; user approvals still required; and next action/owner.",
  'Keep passed, failed, not-run, blocked, and pending states distinct. Preserve exact failure symptoms and repeat counts. Do not convert unknown causes into application defects.',
  'If a workflow ledger is present below, treat it as the durable project state and preserve its unresolved items.',
].join('\n\n');

let ledger = '';
if (existsSync(ledgerPath)) {
  try {
    ledger = readFileSync(ledgerPath, 'utf8').slice(0, 7000);
  } catch {
    /* no ledger */
  }
}

process.stdout.write(
  `${instructions}\n\n${ledger ? `--- CURRENT WORKFLOW LEDGER ---\n${ledger}` : `No ${ledgerRel} ledger exists. Preserve the workflow state from the conversation; do not invent missing values.`}\n`,
);
