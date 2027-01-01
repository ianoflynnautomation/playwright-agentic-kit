// Rules about what an agent's edit may change, not only where. Used by pre-tool-guard.mjs.
import { existsSync, readFileSync } from 'node:fs';

/**
 * The file's text before and after a write tool runs: { before, after }.
 * Returns { error } when the result cannot be predicted, so the caller can refuse.
 */
export function predictChange(toolInput, file) {
  const before = existsSync(file) ? readFileSync(file, 'utf8') : '';
  const content = toolInput.content ?? toolInput.contents;
  if (typeof content === 'string') return { before, after: content };

  const edits = Array.isArray(toolInput.edits) ? toolInput.edits : [toolInput];
  let after = before;
  for (const edit of edits) {
    const from = edit?.old_string ?? edit?.old_str;
    const to = edit?.new_string ?? edit?.new_str;
    // No text at all: a delete, or a tool this file does not know.
    if (typeof from !== 'string' || typeof to !== 'string') return { before, after: '' };
    if (from === '') {
      if (after !== '') return { error: 'old_string is empty, but the file has content' };
      after = to;
    } else if (!after.includes(from)) {
      // The tool may still match loosely (for example curly quotes), so do not assume a no-op.
      return { error: 'old_string does not match the file exactly' };
    } else {
      after = edit.replace_all ? after.split(from).join(to) : after.replace(from, () => to);
    }
  }
  return { before, after };
}

/** Every `####` scenario block, from its heading to the next heading of the same or a higher level. */
export function scenarioBlocks(markdown) {
  const blocks = [];
  let current = null;
  for (const line of markdown.split(/\r?\n/)) {
    if (/^#{1,4}\s/.test(line)) {
      current = /^####\s/.test(line) ? [] : null;
      if (current) blocks.push(current);
    }
    current?.push(line.trimEnd());
  }
  return blocks.map(lines => lines.join('\n').trim());
}

const isApproved = block => /^\s*[-*]\s+Status:\s*`?approved\b/im.test(block);
const title = block => block.split('\n', 1)[0].replace(/^####\s+/, '');

/** Counts each block, so a copy of an approved block is not mistaken for the original. */
function missingFrom(blocks, others) {
  const left = [...others];
  return blocks.filter(block => {
    const at = left.indexOf(block);
    if (at === -1) return true;
    left.splice(at, 1);
    return false;
  });
}

/**
 * Why an agent may not make this change to a feature spec, or null.
 * 'frozen': every block stays as it is (the writers, who add only a numbered title).
 * 'proposals': blocks may be added or changed, but not an approved one, and none may
 * become approved (the planner). Approval is the user's, recorded by a command.
 */
export function specProblem(mode, before, after) {
  const was = scenarioBlocks(before);
  const now = scenarioBlocks(after);
  if (mode === 'frozen') {
    const changed = [...missingFrom(was, now), ...missingFrom(now, was)];
    return changed.length > 0
      ? `may not add, change or remove a scenario block ("${title(changed[0])}"). Report a wrong oracle as a finding`
      : null;
  }
  const lost = missingFrom(was.filter(isApproved), now);
  if (lost.length > 0) return `may not change or remove an approved block ("${title(lost[0])}"). Report it instead`;
  const approved = missingFrom(now.filter(isApproved), was);
  if (approved.length > 0) return `may not approve a scenario ("${title(approved[0])}"). Only the user approves`;
  return null;
}

const HIDES_A_FAILURE = [
  [
    'a skipped, focused or expected-to-fail test',
    /\b(?:test|it|describe|step|setup)(?:\s*\.\s*\w+)*\s*\.\s*(?:only|skip|fixme|fail)\b/g,
  ],
  ['@quarantine', /@quarantine\b/g],
  ['waitForTimeout', /\bwaitForTimeout\s*\(/g],
  ['networkidle', /\bnetworkidle\b/g],
  ['force: true', /\bforce\s*:\s*true\b/g],
  ['retries', /\bretries\s*:\s*[1-9]/g],
];

/** The first failure-hiding construct this change adds, or null. Existing ones may stay or move. */
export function hiddenFailure(before, after) {
  const count = (text, pattern) => text.match(pattern)?.length ?? 0;
  return HIDES_A_FAILURE.find(([, pattern]) => count(after, pattern) > count(before, pattern))?.[0] ?? null;
}
