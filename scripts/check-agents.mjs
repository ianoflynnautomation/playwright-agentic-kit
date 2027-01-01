#!/usr/bin/env node
/**
 * Static checks on the agent, skill and command files, and on the places that list them.
 *
 *   node scripts/check-agents.mjs   exit 1 and list every problem
 *
 * Evals measure behaviour and cost money. This catches what needs no model: a file cut off
 * mid-sentence, a placeholder nobody defines, a gate that cannot receive its answer, an
 * agent missing from a hook, and versions that differ.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MAX_SKILL_LINES = 500;
const MAX_DESCRIPTION = 1024;

export function parse(text) {
  const match = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text);
  if (!match) return null;
  const [, matter, body] = match;
  const block = /^description:\s*(?:[>|]-?\s*\n)?((?:.*\n?)(?:[ \t]+.*\n?)*)/m.exec(matter)?.[1] ?? '';
  const list = key =>
    (new RegExp(`^${key}:\\s*\\n((?:[ \\t]+-[ \\t]+.+\\n?)+)`, 'm').exec(`${matter}\n`)?.[1] ?? '')
      .split('\n')
      .map(line => line.replace(/^[ \t]+-[ \t]+/, '').trim())
      .filter(Boolean);
  return {
    matter,
    body,
    name: /^name:\s*(.+)$/m.exec(matter)?.[1].trim(),
    description: block.replace(/\s+/g, ' ').trim(),
    list,
  };
}

/** Problems in one file. kind is 'agent', 'skill' or 'command'; known holds the kit's names. */
export function checkFile(kind, id, text, known) {
  const doc = parse(text);
  if (!doc) return ['no front matter'];
  const problems = [];
  const { matter, body, description } = doc;

  if (kind !== 'command' && doc.name !== id) problems.push(`name is '${doc.name}', expected '${id}'`);
  if (!description) problems.push('no description');
  if (description.length > MAX_DESCRIPTION) problems.push(`description is over ${MAX_DESCRIPTION} characters`);
  const userOnly = /^disable-model-invocation: true$/m.test(matter);
  if (!userOnly && !/\bUse (when|to|for|after|before)\b/.test(description)) {
    problems.push('description does not say when to use it ("Use when ...")');
  }

  const lastLine = body.trimEnd().split('\n').pop() ?? '';
  if (/[A-Za-z,]$/.test(lastLine) && !/^\s*(#|-|\d+\.|\|)/.test(lastLine)) {
    problems.push(`ends mid-sentence: "...${lastLine.slice(-40)}"`);
  }

  if (kind === 'skill' && text.split('\n').length > MAX_SKILL_LINES) {
    problems.push(`over ${MAX_SKILL_LINES} lines; move detail to references/`);
  }
  if (kind === 'agent') {
    if (!doc.list('skills').includes('agentic-testing')) problems.push('does not preload agentic-testing');
    for (const skill of doc.list('skills')) {
      if (!known.skills.has(skill)) problems.push(`preloads '${skill}', which is not in the plugin`);
    }
    if (!/^maxTurns: \d+$/m.test(matter)) problems.push('no maxTurns');
  }
  if (kind === 'command') {
    if (!userOnly) problems.push('commands change files, so they need disable-model-invocation: true');
    // A forked command runs in its own context. The user's reply goes to the main
    // conversation, which never saw the command's rules.
    if (/^context: fork$/m.test(matter) && /end your turn|on a later turn|when the user replies/i.test(body)) {
      problems.push('waits for a reply, so it cannot use context: fork');
    }
  }

  const prose = body.replace(/```[\s\S]*?```/g, '');
  // A skill that never mentions the config may use braces for something else.
  const usesConfig = kind !== 'skill' || body.includes('agentic.config.json');
  for (const [, name] of usesConfig ? prose.matchAll(/(?<![$\w}])\{([a-z]\w+)\}/g) : []) {
    if (!known.placeholders.has(name) && !['placeholder', 'placeholders'].includes(name)) {
      problems.push(`{${name}} is not in the policy's placeholder table`);
    }
  }
  for (const [, name] of prose.matchAll(/`([a-z][a-z0-9]*(?:-[a-z0-9]+)+)` skill\b/g)) {
    if (!known.skills.has(name) && !known.optionalSkills.has(name)) problems.push(`names an unknown skill '${name}'`);
  }
  return [...new Set(problems)];
}

function checkKit() {
  const read = rel => readFileSync(path.join(KIT, rel), 'utf8');
  const json = rel => JSON.parse(read(rel));
  const core = 'plugins/pw-agentic-core';
  const folders = rel =>
    existsSync(path.join(KIT, rel))
      ? readdirSync(path.join(KIT, rel), { withFileTypes: true })
          .filter(entry => entry.isDirectory())
          .map(entry => entry.name)
      : [];
  const markdown = rel =>
    existsSync(path.join(KIT, rel)) ? readdirSync(path.join(KIT, rel)).filter(file => file.endsWith('.md')) : [];
  const problems = [];
  const add = (where, list) => problems.push(...list.map(problem => `${where}: ${problem}`));

  const plugins = folders('plugins');
  const skillsOf = plugin => folders(`plugins/${plugin}/skills`);
  const table = read(`${core}/skills/agentic-testing/references/policy.md`);
  const known = {
    skills: new Set(skillsOf('pw-agentic-core')),
    optionalSkills: new Set(plugins.filter(p => p !== 'pw-agentic-core').flatMap(skillsOf)),
    // Table rows only: a placeholder used in prose has to be defined in a row.
    placeholders: new Set(
      table
        .split('\n')
        .filter(line => line.startsWith('| `{'))
        .flatMap(line => [...line.split('|')[1].matchAll(/\{(\w+)\}/g)].map(match => match[1])),
    ),
  };

  const agents = plugins.flatMap(plugin =>
    markdown(`plugins/${plugin}/agents`).map(file => ({ plugin, id: file.slice(0, -3) })),
  );
  for (const plugin of plugins) {
    // A plugin may preload its own skills and the core plugin's.
    const own = { ...known, skills: new Set([...known.skills, ...skillsOf(plugin)]) };
    for (const kind of ['agent', 'command']) {
      for (const file of markdown(`plugins/${plugin}/${kind}s`)) {
        const rel = `plugins/${plugin}/${kind}s/${file}`;
        add(rel, checkFile(kind, file.slice(0, -3), read(rel), own));
      }
    }
  }
  for (const plugin of plugins) {
    for (const id of skillsOf(plugin)) {
      const dir = `plugins/${plugin}/skills/${id}`;
      const text = read(`${dir}/SKILL.md`);
      add(`${dir}/SKILL.md`, checkFile('skill', id, text, known));
      const references = path.join(KIT, dir, 'references');
      if (!existsSync(references)) continue;
      for (const file of readdirSync(references)) {
        if (!text.includes(`references/${file}`)) add(dir, [`references/${file} is not mentioned in SKILL.md`]);
      }
    }
  }

  // Every place that lists the agents by name.
  const matcher = new RegExp(json(`${core}/hooks/hooks.json`).hooks.SubagentStop[0].matcher);
  const lists = {
    [`${core}/hooks/scripts/pre-tool-guard.mjs`]: id => new RegExp(`'${id}': \\{`),
    [`${core}/hooks/scripts/subagent-stop.mjs`]: id => new RegExp(`'${id}',`),
    [`${core}/skills/agentic-testing/references/handoff-contract.md`]: id => new RegExp(`^\\| \`${id}\``, 'm'),
    'README.md': id => new RegExp(`^\\| \`${id}\``, 'm'),
  };
  for (const { plugin, id } of agents) {
    if (!matcher.test(`${plugin}:${id}`)) add(`${core}/hooks/hooks.json`, [`SubagentStop does not match ${id}`]);
    for (const [file, pattern] of Object.entries(lists)) {
      if (!pattern(id).test(read(file))) add(file, [`does not list ${id}`]);
    }
  }

  // Versions: the kit, the core plugin and the tools move together; each optional plugin
  // has its own, equal in its manifest and in the marketplace.
  const market = json('.claude-plugin/marketplace.json');
  const version = json('package.json').version;
  const same = (file, actual) =>
    actual === version || add(file, [`version ${actual}, but package.json has ${version}`]);
  same('.claude-plugin/marketplace.json', market.metadata.version);
  same('packages/agentic-tools/package.json', json('packages/agentic-tools/package.json').version);
  same(`${core}/.claude-plugin/plugin.json`, json(`${core}/.claude-plugin/plugin.json`).version);
  // Install instructions must not send a new team to an old release.
  for (const file of ['README.md', `${core}/README.md`, 'workflows/README.md']) {
    for (const [pin, found] of read(file).matchAll(/playwright-agentic-kit(?:#|\/[\w./-]*@|\/)v(\d+\.\d+\.\d+)/g)) {
      if (found !== version) add(file, [`'${pin}' is not version ${version}`]);
    }
  }
  for (const plugin of plugins) {
    const entry = market.plugins.find(p => p.name === plugin);
    const own = json(`plugins/${plugin}/.claude-plugin/plugin.json`).version;
    if (!entry) add('.claude-plugin/marketplace.json', [`does not list ${plugin}`]);
    else if (entry.version !== own)
      add('.claude-plugin/marketplace.json', [`${plugin} is ${entry.version}, not ${own}`]);
  }
  return problems;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const problems = checkKit();
  if (problems.length > 0) {
    console.error(
      `check-agents: ${problems.length} problem${problems.length === 1 ? '' : 's'}:\n${problems.join('\n')}`,
    );
    process.exit(1);
  }
  console.log('check-agents: agents, skills, commands, rosters and versions agree.');
}
