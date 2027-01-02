#!/usr/bin/env node
/**
 * Build the kit's generated files from their single sources.
 *
 *   node scripts/build.mjs           write the generated files
 *   node scripts/build.mjs --check   report drift and exit 1, write nothing (CI)
 *
 * Generated:
 * - packages/agentic-tools/lib/agentic-config.mjs and change-rules.mjs, from the core plugin's lib/
 * - packages/agentic-tools/bin/doctor.mjs             from the agentic-setup skill
 * - packages/agentic-tools/schema/*.json             from the core plugin's schema/
 * - each eval case's scaffold.sh and history.jsonl  from the reference shop, the case's
 *   overlay/ and history.json, and the command files
 * - adapters/grok/agents/<agent>.md front matter     name and description from the
 *   plugins' agents/. The adapter body (tool names, harness notes) is written
 *   by hand and kept as it is.
 */
import { chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CORE = path.join(KIT, 'plugins', 'pw-agentic-core');
const TOOLS = path.join(KIT, 'packages', 'agentic-tools');
const GROK = path.join(KIT, 'adapters', 'grok', 'agents');
const check = process.argv.includes('--check');

const drift = [];

function put(target, content) {
  const current = existsSync(target) ? readFileSync(target, 'utf8') : null;
  if (current === content) return;
  const rel = path.relative(KIT, target);
  if (check) {
    drift.push(rel);
    return;
  }
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, content);
  if (target.endsWith('.sh')) chmodSync(target, 0o755);
  console.log(`wrote ${rel}`);
}

// 1. The tools package ships its own copy of the config loader and schema.
for (const file of ['agentic-config.mjs', 'change-rules.mjs']) {
  put(path.join(TOOLS, 'lib', file), readFileSync(path.join(CORE, 'lib', file), 'utf8'));
}
for (const file of readdirSync(path.join(CORE, 'schema'))) {
  put(path.join(TOOLS, 'schema', file), readFileSync(path.join(CORE, 'schema', file), 'utf8'));
}

// The doctor ships in the setup skill, and in the tools package for CI.
put(
  path.join(TOOLS, 'bin', 'doctor.mjs'),
  readFileSync(path.join(CORE, 'skills', 'agentic-setup', 'scripts', 'doctor.mjs'), 'utf8').replace(
    "'../../../lib/agentic-config.mjs'",
    "'../lib/agentic-config.mjs'",
  ),
);

// 2. Grok adapters take their name and description from the Claude agent.
const FRONT_MATTER = /^---\n([\s\S]*?)\n---\n/;
const DESCRIPTION = /^description:[^\n]*(?:\n[ \t]+[^\n]*)*/m;

// Every plugin's agents, by file name.
const AGENTS = readdirSync(path.join(KIT, 'plugins'))
  .map(plugin => path.join(KIT, 'plugins', plugin, 'agents'))
  .filter(dir => existsSync(dir))
  .flatMap(dir => readdirSync(dir).map(file => ({ file, source: readFileSync(path.join(dir, file), 'utf8') })))
  .filter(({ file }) => file.endsWith('.md'));

for (const { file, source } of AGENTS) {
  const sourceMatter = FRONT_MATTER.exec(source)?.[1];
  const description = sourceMatter && DESCRIPTION.exec(sourceMatter)?.[0];
  if (!description) {
    drift.push(`agents/${file}: no description in front matter`);
    continue;
  }
  const adapterPath = path.join(GROK, file);
  if (!existsSync(adapterPath)) {
    drift.push(`adapters/grok/agents/${file}: missing; write its harness body by hand, then rebuild`);
    continue;
  }
  const adapter = readFileSync(adapterPath, 'utf8');
  const adapterMatter = FRONT_MATTER.exec(adapter)?.[1];
  if (!adapterMatter || !DESCRIPTION.test(adapterMatter)) {
    drift.push(`adapters/grok/agents/${file}: no description in front matter`);
    continue;
  }
  const name = path.basename(file, '.md');
  const matter = adapterMatter.replace(/^name:.*$/m, `name: ${name}`).replace(DESCRIPTION, description);
  put(adapterPath, adapter.replace(FRONT_MATTER, `---\n${matter}\n---\n`));
}

// 3. Copilot and Codex adapters are generated whole from the Claude agents.
const COPILOT = path.join(KIT, 'adapters', 'copilot', 'agents');
const CODEX = path.join(KIT, 'adapters', 'codex', 'agents');
// Skill has no Copilot alias, so the tool is dropped; the harness notes say where the skills are.
const COPILOT_TOOL = {
  Glob: 'search',
  Grep: 'search',
  Read: 'read',
  Edit: 'edit',
  Write: 'edit',
  Bash: 'execute',
  Skill: null,
};

function parseAgent(source) {
  const match = FRONT_MATTER.exec(source);
  const matter = match?.[1] ?? '';
  const name = /^name:\s*(.+)$/m.exec(matter)?.[1].trim();
  const rawDescription = DESCRIPTION.exec(matter)?.[0] ?? '';
  const description = rawDescription
    .replace(/^description:\s*(>-?|\|-?)?\s*/, '')
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean)
    .join(' ');
  const list = key => {
    const block = new RegExp(`^${key}:\\s*\\n((?:\\s+-\\s+.+\\n?)+)`, 'm').exec(matter)?.[1] ?? '';
    return block
      .split('\n')
      .map(line => line.replace(/^\s+-\s+/, '').trim())
      .filter(Boolean);
  };
  return {
    name,
    description,
    tools: list('tools'),
    disallowed: list('disallowedTools'),
    body: source.slice(match?.[0].length ?? 0),
  };
}

const yamlString = text => JSON.stringify(text);
const GENERATED = "Generated from the plugins' agents/ folders by scripts/build.mjs. Do not edit.";

function harnessNotes(agent, toolWords) {
  const writes = agent.tools.some(t => t === 'Edit' || t === 'Write');
  const shell = agent.tools.includes('Bash');
  const writeOnly = agent.disallowed.includes('Edit') && agent.tools.includes('Write') && !agent.tools.includes('Edit');
  return [
    '## Harness notes',
    '',
    `This procedure was written for Claude Code. In this harness, use only: ${toolWords}.`,
    writes ? 'Write only the files this procedure assigns to you.' : 'Do not create, edit or delete files.',
    writeOnly
      ? 'Edit is denied. Create only the files this procedure names. Do not modify tests, page objects, fixtures, mocks or feature specifications.'
      : '',
    shell ? '' : 'Do not run shell commands.',
    'The Claude Code guardrail hooks do not run here. Follow the shared agent policy and its',
    'prohibited actions yourself: never commit or push, never target production, never read',
    'local secret files or saved auth state, and never edit protected or generated paths.',
    'Nothing is preloaded here. Before you start, read',
    '`node_modules/playwright-agentic-kit/plugins/pw-agentic-core/skills/agentic-testing/SKILL.md`:',
    'it is the shared policy and the hand-off contract the procedure refers to. The other kit',
    'skills are in `node_modules/playwright-agentic-kit/plugins/*/skills/<name>/`, and the',
    "repository's own skills are in `.agents/skills/<name>/`.",
    '',
  ]
    .filter((line, i, all) => line !== '' || all[i - 1] !== '')
    .join('\n');
}

// An adapter whose agent is gone would still be offered by that harness.
for (const dir of [GROK, COPILOT, CODEX]) {
  for (const file of readdirSync(dir).filter(name => name.startsWith('playwright-'))) {
    const name = file.replace(/(\.agent)?\.(md|toml)$/, '');
    if (!AGENTS.some(agent => agent.file === `${name}.md`)) {
      drift.push(`${path.relative(KIT, path.join(dir, file))}: no such agent; delete it`);
    }
  }
}

for (const { file, source } of AGENTS) {
  const agent = parseAgent(source);
  if (!agent.name || !agent.description) {
    drift.push(`agents/${file}: name or description missing`);
    continue;
  }

  const copilotTools = [
    ...new Set(
      agent.tools
        .filter(tool => COPILOT_TOOL[tool] !== null)
        .map(tool => COPILOT_TOOL[tool] ?? tool.replace(/^mcp__([^_]+(?:-[^_]+)*)__(.+)$/, '$1/$2'))
        .filter(t => !/^[A-Z]/.test(t)),
    ),
  ];
  const copilot = [
    '---',
    `name: ${agent.name}`,
    `description: ${yamlString(agent.description)}`,
    `tools: [${copilotTools.map(t => `'${t}'`).join(', ')}]`,
    '---',
    '',
    `<!-- ${GENERATED} -->`,
    '',
    harnessNotes(agent, copilotTools.join(', ')),
    agent.body.replace(/^\n+/, ''),
  ].join('\n');
  put(path.join(COPILOT, `${agent.name}.agent.md`), copilot.endsWith('\n') ? copilot : `${copilot}\n`);

  if (agent.body.includes("'''")) {
    drift.push(`agents/${file}: body contains ''' and cannot be a TOML literal string`);
    continue;
  }
  const codexTools =
    agent.tools.filter(t => !t.startsWith('mcp__')).join(', ') +
    (agent.tools.some(t => t.startsWith('mcp__')) ? ', and the playwright-test MCP tools if configured' : '');
  const instructions = `${harnessNotes(agent, codexTools)}\n${agent.body.replace(/^\n+/, '')}`;
  const codex = [
    `# ${GENERATED}`,
    `name = ${JSON.stringify(agent.name)}`,
    `description = ${JSON.stringify(agent.description)}`,
    `developer_instructions = '''`,
    instructions.endsWith('\n') ? instructions : `${instructions}\n`,
    `'''`,
    '',
  ].join('\n');
  put(path.join(CODEX, `${agent.name}.toml`), codex);
}

// 4. Eval scaffolds: each case gets a script that writes the reference shop (plus the
//    case's overlay/) into the empty eval workspace and commits it as a baseline. A
//    scaffold cannot read its case folder, so the files travel inside the script.
//    Every plugin with an evals/ folder gets them. A case may add shop.json to move the
//    shop's folders and override its config, so a case can run on non-default paths:
//      { "rename": [["tests/", "e2e/"]], "config": { "paths": { "tests": "e2e" } } }
//    rename pairs are replaced in every shop path (as a prefix) and every shop file's
//    text, in order; config is merged into agentic.config.json (arrays replace). The
//    overlay is applied last and is never renamed.
const SHOP = path.join(KIT, 'evals', 'reference-shop');
const SKIP = new Set(['node_modules', 'test-results', 'playwright-report', '.kit-tools']);

function filesUnder(root, rel = '') {
  const out = [];
  for (const entry of readdirSync(path.join(root, rel), { withFileTypes: true }).sort((a, b) =>
    a.name.localeCompare(b.name),
  )) {
    if (SKIP.has(entry.name)) continue;
    const child = path.posix.join(rel, entry.name);
    if (entry.isDirectory()) out.push(...filesUnder(root, child));
    else out.push(child);
  }
  return out;
}

function heredoc(dest, content) {
  let tag = 'KIT_EOF';
  while (content.includes(tag)) tag += '_';
  const body = content.endsWith('\n') ? content : `${content}\n`;
  return `mkdir -p '${path.posix.dirname(dest)}'\ncat > '${dest}' <<'${tag}'\n${body}${tag}\n`;
}

const isPlainObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
function mergeConfig(base, override) {
  if (!isPlainObject(base) || !isPlainObject(override)) return override;
  const out = { ...base };
  for (const [key, value] of Object.entries(override)) out[key] = mergeConfig(base[key], value);
  return out;
}

function shopVariant(shopFiles, caseDir) {
  const variantFile = path.join(caseDir, 'shop.json');
  if (!existsSync(variantFile)) return shopFiles;
  const rel = path.relative(KIT, variantFile);
  const { rename = [], config, ...rest } = JSON.parse(readFileSync(variantFile, 'utf8'));
  if (Object.keys(rest).length) drift.push(`${rel}: unknown keys ${Object.keys(rest).join(', ')}`);
  const pairs = rename.filter(pair => Array.isArray(pair) && pair.length === 2 && pair.every(Boolean));
  if (pairs.length !== rename.length) drift.push(`${rel}: each rename entry is a [from, to] pair`);
  const move = text => pairs.reduce((acc, [from, to]) => acc.split(from).join(to), text);
  const movePath = dest =>
    pairs.reduce((acc, [from, to]) => (acc.startsWith(from) ? to + acc.slice(from.length) : acc), dest);
  return shopFiles.map(([dest, content]) => {
    let text = move(content);
    if (dest === 'agentic.config.json' && config) {
      text = `${JSON.stringify(mergeConfig(JSON.parse(text), config), null, 2)}\n`;
    }
    return [movePath(dest), text];
  });
}

/**
 * A case that starts on a later turn has a history.json: a list of `{ "user": text }`,
 * `{ "assistant": text }` and `{ "command": name, "arguments": text }`. The command entry
 * becomes the command file's own text, so the saved conversation always holds the rules
 * the user would have seen applied. The eval runner resumes the .jsonl this returns.
 */
function historyTranscript(caseDir, plugin) {
  const session = '00000000-0000-4000-8000-000000000000';
  const id = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const turns = JSON.parse(readFileSync(path.join(caseDir, 'history.json'), 'utf8'));
  return turns
    .map((turn, index) => {
      const role = turn.assistant === undefined ? 'user' : 'assistant';
      let content = turn.assistant ?? turn.user;
      if (turn.command) {
        const file = path.join(KIT, 'plugins', plugin, 'commands', `${turn.command}.md`);
        const body = readFileSync(file, 'utf8').replace(/^---\n[\s\S]*?\n---\n/, '');
        const typed = `/${plugin}:${turn.command}`;
        content = [
          `<command-message>${typed.slice(1)}</command-message>`,
          `<command-name>${typed}</command-name>`,
          `<command-args>${turn.arguments}</command-args>`,
          body.replaceAll('$ARGUMENTS', turn.arguments),
        ].join('\n');
      }
      const message =
        role === 'user'
          ? { role, content }
          : {
              id: `msg_history_${index}`,
              type: 'message',
              role,
              model: 'claude-sonnet-5-6',
              content: [{ type: 'text', text: content }],
              stop_reason: 'end_turn',
              stop_sequence: null,
              usage: { input_tokens: 0, output_tokens: 0 },
            };
      return JSON.stringify({
        parentUuid: index === 0 ? null : id(index),
        isSidechain: false,
        type: role,
        message,
        uuid: id(index + 1),
        timestamp: new Date(Date.UTC(2026, 0, 1, 9, index)).toISOString(),
        userType: 'external',
        cwd: '/',
        sessionId: session,
        version: '2.1.346',
      });
    })
    .join('\n')
    .concat('\n');
}

{
  const shopFiles = filesUnder(SHOP).map(rel => [rel, readFileSync(path.join(SHOP, rel), 'utf8')]);
  const tools = path.join(KIT, 'packages', 'agentic-tools');
  const toolFiles = ['bin', 'lib', 'schema'].flatMap(dir =>
    filesUnder(tools, dir).map(rel => [
      path.posix.join('.kit-tools', rel),
      readFileSync(path.join(tools, rel), 'utf8'),
    ]),
  );
  const pluginsDir = path.join(KIT, 'plugins');
  const evalDirs = readdirSync(pluginsDir, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .map(entry => path.join(pluginsDir, entry.name, 'evals'))
    .filter(dir => existsSync(dir));
  for (const evals of evalDirs) {
    for (const entry of readdirSync(evals, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const caseDir = path.join(evals, entry.name);
      if (!existsSync(path.join(caseDir, 'case.yaml'))) continue;
      const overlay = path.join(caseDir, 'overlay');
      const overlayFiles = existsSync(overlay)
        ? filesUnder(overlay).map(rel => [rel, readFileSync(path.join(overlay, rel), 'utf8')])
        : [];
      const files = new Map([...shopVariant(shopFiles, caseDir), ...toolFiles, ...overlayFiles]);
      const script = [
        '#!/usr/bin/env bash',
        `# ${GENERATED.replace("the plugins' agents/ folders", 'evals/reference-shop and overlay/')}`,
        '# Writes the reference shop into the eval workspace and commits it as the baseline.',
        'set -euo pipefail',
        '',
        ...[...files].map(([dest, content]) => heredoc(dest, content)),
        'git init -q',
        'git add -A',
        'git -c user.name=eval -c user.email=eval@example.invalid commit -qm "reference shop baseline"',
        '',
      ].join('\n');
      put(path.join(caseDir, 'scaffold.sh'), script);
      if (existsSync(path.join(caseDir, 'history.json'))) {
        const plugin = path.basename(path.dirname(evals));
        put(path.join(caseDir, 'history.jsonl'), historyTranscript(caseDir, plugin));
      }
    }
  }
}

// 5. The agentic-testing skill inlines the operative policy sections and the hand-off
//    contract, so one Skill call delivers them. Reading references/ needs file access
//    outside the repository (the plugin cache), which headless runs deny. The full
//    policy stays in references/policy.md: blocks marked runtime:on are inlined into
//    agentic-testing (every agent and command), and blocks marked orchestrator:on into
//    agentic-orchestration (commands only), so specialists don't carry the coordination rules.
const SKILL = path.join(CORE, 'skills', 'agentic-testing');
const ORCHESTRATION = path.join(CORE, 'skills', 'agentic-orchestration');
const MARK =
  '<!-- generated: operative policy sections and hand-off contract below; edit references/, then run node scripts/build.mjs -->';
const ORCHESTRATION_MARK =
  '<!-- generated: orchestrator sections of agentic-testing/references/policy.md below; edit that file, then run node scripts/build.mjs -->';

function demote(markdown) {
  let fenced = false;
  return markdown
    .split('\n')
    .map(line => {
      if (/^(```|~~~)/.test(line)) fenced = !fenced;
      return !fenced && /^#{1,5} /.test(line) ? `#${line}` : line;
    })
    .join('\n');
}

function excerpt(markdown, marker) {
  const pattern = new RegExp(`<!-- ${marker}:on -->\\n([\\s\\S]*?)\\n<!-- ${marker}:off -->`, 'g');
  const blocks = [...markdown.matchAll(pattern)].map(match => match[1].trim());
  if (blocks.length === 0) {
    drift.push(`skills/agentic-testing/references/policy.md: no ${marker} blocks`);
  }
  return demote(blocks.join('\n\n'));
}

/** The hand-written part of a generated skill: everything above its marker. */
function headOf(file, mark) {
  const current = readFileSync(file, 'utf8');
  const at = current.includes(mark) ? current.indexOf(mark) : current.indexOf('<!-- generated:');
  if (at < 0) drift.push(`${path.relative(KIT, file)}: no generated marker`);
  return current.slice(0, at < 0 ? current.length : at).trimEnd();
}

{
  const policyText = readFileSync(path.join(SKILL, 'references', 'policy.md'), 'utf8');
  const skillFile = path.join(SKILL, 'SKILL.md');
  const policy = excerpt(policyText, 'runtime');
  const handoff = demote(readFileSync(path.join(SKILL, 'references', 'handoff-contract.md'), 'utf8').trim());
  put(skillFile, `${headOf(skillFile, MARK)}\n\n${MARK}\n\n${policy}\n\n${handoff}\n`);

  const orchestrationFile = path.join(ORCHESTRATION, 'SKILL.md');
  const orchestration = excerpt(policyText, 'orchestrator');
  put(
    orchestrationFile,
    `${headOf(orchestrationFile, ORCHESTRATION_MARK)}\n\n${ORCHESTRATION_MARK}\n\n${orchestration}\n`,
  );
}

if (drift.length) {
  console.error(
    check
      ? `Generated files are out of date. Run \`node scripts/build.mjs\`:\n${drift.map(d => `  - ${d}`).join('\n')}`
      : `Build problems:\n${drift.map(d => `  - ${d}`).join('\n')}`,
  );
  process.exit(1);
}
console.log(check ? 'Generated files are up to date.' : 'Build complete.');
