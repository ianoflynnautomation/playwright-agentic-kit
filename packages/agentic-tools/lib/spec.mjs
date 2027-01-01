// Reads a feature spec. One parser for spec-check, `agentic status`, `agentic show` and the gate.
import { createHash } from 'node:crypto';

/** One form for a title, so `${expr}` in a test and `<word>` in a spec compare as equal. */
export const normalise = title =>
  title
    .replace(/`/g, '')
    .replace(/\$\{[^}]*\}/g, '<x>')
    .replace(/<[^>]+>/g, '<x>')
    .replace(/["']<x>["']/g, '<x>')
    .replace(/\s+/g, ' ')
    .trim();

const SCENARIO_ID = '[A-Z][A-Z0-9]*-\\d+';
const WITH_ID = new RegExp(`^(${SCENARIO_ID})\\s*·\\s*(.+)$`);

/** `UI-14 · shopper should pay` as its id and title. The id is null in the format before 3.0. */
export function splitId(text) {
  const match = WITH_ID.exec(text.trim());
  return match ? { id: match[1], title: match[2].trim() } : { id: null, title: text.trim() };
}

/** What a person approves: the title, what it covers, the oracle, the steps and the expected results. */
export const contract = block => ({
  Title: normalise(block.title),
  Covers: block.covers ?? '',
  Oracle: block.oracle ?? '',
  Steps: block.steps.join('\n'),
  'Expected results': block.expected.join('\n'),
});

export const contractHash = block =>
  createHash('sha256')
    .update(JSON.stringify(contract(block)).replace(/\s+/g, ' '))
    .digest('hex')
    .slice(0, 16);

/** 'approved', 'changed' (approved once, edited since) or 'none'. */
export function approvalState(block, records) {
  const record = block.id ? records[block.id] : undefined;
  if (!record) return 'none';
  return record.hash === contractHash(block) ? 'approved' : 'changed';
}

/** The records in one approvals file. Throws on a file that cannot be trusted. */
export function parseApprovals(text) {
  const { scenarios } = JSON.parse(text);
  if (scenarios === null || typeof scenarios !== 'object' || Array.isArray(scenarios)) throw new Error('no scenarios');
  return scenarios;
}

/** One line for each scenario, in id order, so two branches rarely touch the same line. */
export function formatApprovals(feature, records) {
  const ids = Object.keys(records).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  const lines = ids.map(id => {
    const fields = Object.entries(records[id]).map(([key, value]) => `"${key}": ${JSON.stringify(value)}`);
    return `    "${id}": { ${fields.join(', ')} }`;
  });
  const body = lines.length > 0 ? `{\n${lines.join(',\n')}\n  }` : '{}';
  return `{\n  "version": 1,\n  "feature": ${JSON.stringify(feature)},\n  "scenarios": ${body}\n}\n`;
}

/** `- Status: held · <why>`: the application contradicts this scenario. Not part of the approval. */
const HELD = /^- Status:[ \t]*held\b[ \t]*·?[ \t]*(.*)$/m;

/** The spec with one block marked held for `reason`, or no longer held when `reason` is null. */
export function setHeld(md, block, reason) {
  const lines = md.split('\n');
  const next = lines.findIndex((line, i) => i >= block.line && /^#{1,4} /.test(line));
  const end = next === -1 ? lines.length : next;
  const body = lines.slice(block.line, end).filter(line => !HELD.test(line));
  if (reason !== null) {
    const covers = body.findIndex(line => /^- Covers:/.test(line));
    body.splice(covers + 1, 0, `- Status: held · ${reason}`);
  }
  return [...lines.slice(0, block.line), ...body, ...lines.slice(end)].join('\n');
}

function section(md, heading) {
  const start = md.search(new RegExp(`^## ${heading}\\b.*$`, 'm'));
  if (start === -1) return { text: '', offset: 0 };
  const from = md.indexOf('\n', start) + 1;
  if (from === 0) return { text: '', offset: md.length };
  const after = md.slice(from);
  const next = after.search(/^## /m);
  return { text: next === -1 ? after : after.slice(0, next), offset: from };
}

function isElsewhere(ownedBy) {
  return /\b(?:app repo|application repository)\b/i.test(ownedBy);
}

/** The parser for one suite: `tests` is paths.tests, `requirementId` is specCheck.requirementId. */
export function specParser({ tests, requirementId = null }) {
  const root = tests.replace(/\/+$/, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const slicePath = new RegExp(`\`(${root}/[^\`]+)\``);

  function requirementIds(text) {
    if (requirementId) return [...new Set([...text.matchAll(new RegExp(requirementId, 'g'))].map(match => match[0]))];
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

  function scenarioEntries(md) {
    const entries = [];
    for (const line of section(md, 'Scenarios').text.split('\n')) {
      const bullet = line.match(/^- (.+)$/)?.[1];
      const withId = bullet && splitId(bullet).id ? splitId(bullet) : null;
      const raw = withId?.title ?? line.match(/^\d+\.\s+(.+)$/)?.[1];
      if (!raw) continue;
      const note = raw.match(/\s*·\s*(.*)$/)?.[1] ?? '';
      entries.push({
        id: withId?.id ?? null,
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
    for (const line of section(md, 'Coverage').text.split('\n')) {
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
    const planned = section(md, 'Planned');
    const starts = [...planned.text.matchAll(/^#### /gm)].map(match => match.index);
    return starts.map((start, i) => {
      const chunk = planned.text.slice(start + 5, starts[i + 1] ?? planned.text.length);
      const breakAt = chunk.indexOf('\n');
      const { id, title } = splitId(breakAt === -1 ? chunk : chunk.slice(0, breakAt));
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
      const held = body.match(HELD)?.[1].trim() ?? null;
      const coverIds = covers && !/^none\b/i.test(covers) ? requirementIds(covers) : [];
      const design = body.match(/^(?:- )?(?:Test design|Layer):\s*(.*)$/m)?.[1]?.trim() ?? null;
      return {
        id,
        title,
        covers,
        oracle,
        steps,
        expected,
        status,
        held,
        coverIds,
        layer: design === null ? null : (/^[A-Za-z0-9]+/.exec(design)?.[0] ?? null),
        line: md.slice(0, planned.offset + start).split('\n').length,
        // A deeper section after the last block (`### Notes`) is not part of it.
        text: `#### ${chunk.split(/^#{1,3} /m)[0]}`.trim(),
      };
    });
  }

  function readSpec(md) {
    const sliceLine = md.match(/^\*\*Slice\*\*:(.*)$/m);
    const numbered = scenarioEntries(md);
    return {
      slice: sliceLine?.[1].match(slicePath)?.[1] ?? null,
      titles: numbered.map(entry => entry.title),
      blocks: plannedBlocks(md),
      rows: coverageRows(md),
      numbered,
      parked: normalise(section(md, 'Held').text + section(md, 'Rejected').text),
      withdrawn: normalise(
        md
          .split('\n')
          .filter(line => /\b(?:withdrawn|retired)\b/i.test(line) && /["“`]/.test(line))
          .join('\n'),
      ),
    };
  }

  return { readSpec };
}

/**
 * Where each `####` block stands. The first rule that fits wins: held, implemented, skipped,
 * incomplete, approved (ready to implement), changed (edited since its approval), proposed.
 */
export function scenarioSets(spec, tests, approvals) {
  const listed = new Set(spec.titles.map(normalise));
  const byTitle = new Map(tests.map(test => [normalise(test.title), test]));
  return spec.blocks.map(block => {
    const key = normalise(block.title);
    const test = byTitle.get(key);
    const approval = approvalState(block, approvals);
    const row = (set, reason = null) => ({
      id: block.id,
      title: block.title,
      set,
      reason,
      approval,
      layer: block.layer,
      covers: block.covers,
      line: block.line,
      test: test ? `${test.file}:${test.line}` : null,
    });
    if (block.held !== null) return row('held', block.held || 'no reason given');
    if (test) return row('implemented', approval === 'approved' ? null : `approval: ${approval}`);
    if (listed.has(key)) return row('implemented', 'listed under Scenarios, but no test has this title');
    if (spec.parked.includes(key)) return row('skipped', 'also listed under Held or Rejected');
    if (spec.withdrawn.includes(key)) return row('skipped', 'withdrawn or retired');
    if (block.status) return row('skipped', `Status is ${block.status}`);
    const missing = [
      !block.id && 'id',
      !block.covers && 'Covers',
      !block.oracle && 'Oracle',
      !block.layer && 'Test design or Layer',
    ].filter(Boolean);
    if (missing.length > 0) return row('incomplete', `no ${missing.join(', no ')}`);
    if (approval === 'changed') return row('changed', 'edited since it was approved');
    return row(approval === 'approved' ? 'approved' : 'proposed');
  });
}

/**
 * Converts one spec from the format before 3.0: numbered titles get ids, `Status: approved`
 * goes, and the approved and tested blocks are returned as approval records. Numbers stay, so
 * "UI 14" in the prose still names UI-14. `isTested` says whether a title has a test.
 */
export function migrateSpec(md, { readSpec, isTested, at }) {
  const ids = new Map();
  const highest = {};
  const use = (prefix, number) => {
    highest[prefix] = Math.max(highest[prefix] ?? 0, number);
    return `${prefix}-${number}`;
  };
  for (const [, prefix, number] of md.matchAll(/\b([A-Z][A-Z0-9]*)-(\d+) (?:·|withdrawn)/g))
    use(prefix, Number(number));

  const scenarios = section(md, 'Scenarios');
  let prefix = 'S';
  const listed = scenarios.text.split('\n').map(line => {
    const heading = /^### ([A-Za-z0-9]+)/.exec(line);
    if (heading) prefix = heading[1].toUpperCase().replace(/^(?=\d)/, 'S');
    const entry = /^(\d+)\.\s+(.+)$/.exec(line);
    if (entry) {
      const id = use(prefix, Number(entry[1]));
      const title = entry[2].replace(/\s*\(`@[^)]*\)/g, '').replace(/\s*·.*$/, '');
      ids.set(normalise(title), id);
      return `- ${id} · ${entry[2]}`;
    }
    const known = /^- (.+)$/.exec(line);
    if (known && splitId(known[1]).id) {
      const { id, title } = splitId(known[1]);
      ids.set(normalise(title.replace(/\s*\(`@[^)]*\)/g, '').replace(/\s*·.*$/, '')), id);
    }
    const gone = /^- (\d+)( (?:withdrawn|retired)\b.*)$/.exec(line);
    return gone ? `- ${use(prefix, Number(gone[1]))}${gone[2]}` : line;
  });
  // One list now, where a withdrawn bullet used to split the numbers into two.
  const isBullet = line => /^- /.test(line ?? '');
  const list = listed.filter((line, i) => line !== '' || !isBullet(listed[i - 1]) || !isBullet(listed[i + 1]));
  let out = md.slice(0, scenarios.offset) + list.join('\n') + md.slice(scenarios.offset + scenarios.text.length);

  const planned = section(out, 'Planned');
  const approved = new Set();
  const blocks = readSpec(out).blocks;
  let index = 0;
  const text = planned.text.replace(/^#### .*$/gm, line => {
    const block = blocks[index++];
    const id = block.id ?? ids.get(normalise(block.title)) ?? null;
    const layer = (block.layer ?? 'S').toUpperCase();
    const own = id ?? use(layer, (highest[layer] ?? 0) + 1);
    if (/^`?approved\b/i.test(block.status ?? '') || isTested(block.title)) approved.add(own);
    return block.id ? line : `#### ${own} · ${block.title}`;
  });
  out =
    out.slice(0, planned.offset) +
    text.replace(/^- Status:\s*`?approved\b.*\n/gim, '') +
    out.slice(planned.offset + planned.text.length);

  const records = {};
  for (const block of readSpec(out).blocks) {
    if (approved.has(block.id)) records[block.id] = { hash: contractHash(block), at, migrated: true };
  }
  return { md: out, records };
}

/** A file name for one scenario's evidence: readable, and unique when long titles share a start. */
export function scenarioSlug(title) {
  const key = normalise(title);
  const words = key
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `${words.slice(0, 70).replace(/-$/, '')}-${createHash('sha256').update(key).digest('hex').slice(0, 8)}`;
}
