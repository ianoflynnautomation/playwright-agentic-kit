// Rules about what an agent's edit may change, not only where. Used by pre-tool-guard.mjs
// and, through the tools package, by the integrity gate.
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

/**
 * Why the planner may not make this change to a feature spec, or null. It may add and edit
 * proposals, but an approved block stays as it is. `approved` holds the ids with a record.
 */
export function specProblem(before, after, approved) {
  const id = block => /^####\s+([A-Z][A-Z0-9]*-\d+)\s*·/.exec(block)?.[1];
  const now = scenarioBlocks(after);
  const lost = scenarioBlocks(before).find(block => approved.has(id(block)) && !now.includes(block));
  return lost ? `may not change or remove the approved scenario ${id(lost)}. Report it instead` : null;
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

/** How often each failure-hiding construct appears, and where it first does. */
export function constructCounts(text) {
  return Object.fromEntries(
    HIDES_A_FAILURE.map(([name, pattern]) => {
      const matches = [...text.matchAll(pattern)];
      return [name, { count: matches.length, index: matches[0]?.index ?? 0 }];
    }),
  );
}

/** The first failure-hiding construct this change adds, or null. Existing ones may stay or move. */
export function hiddenFailure(before, after) {
  const was = constructCounts(before);
  return Object.entries(constructCounts(after)).find(([name, { count }]) => count > was[name].count)?.[0] ?? null;
}
