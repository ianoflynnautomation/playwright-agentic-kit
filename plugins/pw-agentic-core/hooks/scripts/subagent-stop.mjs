#!/usr/bin/env node
// SubagentStop: require a concise, evidence-oriented handoff from named Playwright agents.
import { readFileSync } from 'node:fs';

const REQUIRED_SECTIONS = [
  'Status',
  'Task',
  'Scope',
  'Findings',
  'Changed files',
  'Verification',
  'Outstanding issues',
  'Recommended next action',
];
const VALID_AGENTS = new Set([
  'playwright-api-tester',
  'playwright-exploratory-tester',
  'playwright-test-generator',
  'playwright-test-investigator',
  'playwright-test-planner',
  'playwright-test-reviewer',
]);

function readInput() {
  try {
    return JSON.parse(readFileSync(0, 'utf8'));
  } catch {
    return null;
  }
}

/** The text under a heading, up to the next heading of the same or a higher level. */
function sectionBody(message, heading) {
  const lines = message.split(/\r?\n/);
  const isHeading = line => /^(#{2,6})\s+(.+?)\s*#*$/.exec(line);
  const start = lines.findIndex(line => isHeading(line)?.[2].toLowerCase() === heading.toLowerCase());
  if (start === -1) return '';
  const level = isHeading(lines[start])[1].length;
  const rest = lines.slice(start + 1);
  const end = rest.findIndex(line => (isHeading(line)?.[1].length ?? Infinity) <= level);
  return (end === -1 ? rest : rest.slice(0, end)).join('\n').trim();
}

function emit(payload) {
  process.stdout.write(`${JSON.stringify(payload)}\n`);
}

const input = readInput();
// Claude sends agent_type. Grok sends subagentType on SubagentStop.
// An agent loaded from a plugin may arrive as `<plugin>:<agent>`.
const agentType = String(input?.agent_type ?? input?.subagent_type ?? input?.subagentType ?? '')
  .split(':')
  .pop();
if (!input || !VALID_AGENTS.has(agentType)) process.exit(0);

const message =
  typeof input.last_assistant_message === 'string'
    ? input.last_assistant_message
    : typeof input.lastAssistantMessage === 'string'
      ? input.lastAssistantMessage
      : '';
const missing = [];
if (!/^#{2,4}\s+Agent Handoff\s*$/m.test(message)) missing.push('## Agent Handoff');
for (const heading of REQUIRED_SECTIONS) {
  if (!sectionBody(message, heading)) missing.push(`### ${heading}`);
}

// A sentence may follow the status. The contract's own list of choices, left as it is, is not one.
const status = sectionBody(message, 'Status');
if (status && !/^[`*_]*(?:COMPLETED|PARTIAL|BLOCKED|FAILED)\b(?![`*_\s]*\|)/i.test(status)) {
  missing.push('Status must start with COMPLETED, PARTIAL, BLOCKED, or FAILED');
}
const verification = sectionBody(message, 'Verification');
if (verification && !/\[(PASS|FAIL|NOT RUN|BLOCKED)\]/i.test(verification)) {
  missing.push('Verification must include [PASS], [FAIL], [NOT RUN], or [BLOCKED]');
}

if (missing.length === 0) process.exit(0);

const reason = [
  `The ${agentType} handoff does not satisfy the shared contract.`,
  `Missing or invalid: ${missing.join(', ')}.`,
  "Return the complete '## Agent Handoff' structure from the hand-off contract (references/handoff-contract.md in the agentic-testing skill).",
  'Be truthful: use [NOT RUN] when tests were not executed. Do not invent passing evidence.',
].join(' ');

// Permit one repair cycle. stop_hook_active prevents an endless block loop.
if (input.stop_hook_active === true || input.stopHookActive === true) {
  emit({
    hookSpecificOutput: {
      hookEventName: 'SubagentStop',
      additionalContext: `${reason} This is the final handoff attempt; make the remaining gaps explicit rather than claiming completion.`,
    },
  });
  process.exit(0);
}

emit({
  decision: 'block',
  reason,
  hookSpecificOutput: {
    hookEventName: 'SubagentStop',
    additionalContext:
      'Use the shared agent handoff contract. A blocked handoff is not a failed task; report the actual status and evidence.',
  },
});
