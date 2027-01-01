#!/usr/bin/env node
/**
 * Is this repository ready for the Playwright agents?
 *
 *   node doctor.mjs           print PASS, WARN or FAIL per check; exit 1 on a FAIL
 *   node doctor.mjs --json    the same results as JSON
 *
 * Reads files only. It never opens the application, runs a test or changes a file.
 * FAIL: an agent or a hook will not work. WARN: it works, with something missing.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { CONFIG_FILE, DEFAULTS, defaultConfig, loadConfig } from '../../../lib/agentic-config.mjs';

const root = process.cwd();
const results = [];
const report = (level, check, detail, fix) => results.push({ level, check, detail, ...(fix ? { fix } : {}) });
const has = rel => existsSync(path.join(root, rel));
const readJson = rel => {
  try {
    return JSON.parse(readFileSync(path.join(root, rel), 'utf8'));
  } catch {
    return null;
  }
};

/** Keys the loader would ignore without a word: a typo there silently means "use the default". */
function unknownKeys(value, defaults, prefix = '') {
  const isObject = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  return Object.entries(value).flatMap(([key, child]) => {
    if (prefix === '' && key === '$schema') return [];
    if (!(key in defaults)) return prefix === 'commands.' ? [] : [`${prefix}${key}`];
    return isObject(child) && isObject(defaults[key]) ? unknownKeys(child, defaults[key], `${prefix}${key}.`) : [];
  });
}

function checkConfig() {
  try {
    const { config, source } = loadConfig(root);
    if (source === 'defaults') {
      report('WARN', 'config', `no ${CONFIG_FILE}; every value is the kit default`, `Create ${CONFIG_FILE}.`);
      return config;
    }
    const unknown = unknownKeys(readJson(CONFIG_FILE), DEFAULTS);
    if (unknown.length > 0) {
      report('FAIL', 'config', `unknown keys are ignored: ${unknown.join(', ')}`, 'Fix the spelling, or remove them.');
    } else {
      report('PASS', 'config', `${CONFIG_FILE} is valid`);
    }
    return config;
  } catch (error) {
    report('FAIL', 'config', error.message, 'Until this is fixed, the hooks refuse every other edit.');
    return defaultConfig();
  }
}

/** Agents that 3.0 replaced. Instructions that still name one send work to nobody. */
const RETIRED = {
  'playwright-test-healer': 'playwright-test-investigator',
  'playwright-flake-hunter': 'playwright-test-investigator',
  'playwright-mutation-auditor': 'playwright-test-investigator (with the mutation-audit skill)',
};

function checkRetiredAgents() {
  const listed = ['.github/workflows', '.github/aw', '.claude/commands', '.claude/rules'].flatMap(dir =>
    has(dir)
      ? readdirSync(path.join(root, dir))
          .filter(name => name.endsWith('.md'))
          .map(name => `${dir}/${name}`)
      : [],
  );
  const files = ['AGENTS.md', 'CLAUDE.md', '.claude/settings.json', ...listed].filter(has);
  for (const [name, replacement] of Object.entries(RETIRED)) {
    const where = files.filter(file => readFileSync(path.join(root, file), 'utf8').includes(name));
    if (where.length > 0) report('WARN', 'retired agent', `${name} in ${where.join(', ')}`, `Use ${replacement}.`);
  }
}

function checkPlaywright(config) {
  const installed = readJson('node_modules/@playwright/test/package.json');
  if (installed) report('PASS', 'playwright', `@playwright/test ${installed.version}`);
  else report('FAIL', 'playwright', '@playwright/test is not installed', 'Install the project dependencies.');

  for (const file of new Set([config.playwright.uiConfig, config.playwright.apiConfig])) {
    if (has(file)) report('PASS', 'playwright config', file);
    else
      report('FAIL', 'playwright config', `${file} does not exist`, 'Set playwright.uiConfig or playwright.apiConfig.');
  }

  if (readJson('.mcp.json')?.mcpServers?.['playwright-test']) {
    report('PASS', 'browser for agents', '.mcp.json registers playwright-test');
  } else {
    report(
      'WARN',
      'browser for agents',
      '.mcp.json has no playwright-test server: the planner works from code only, and the generator cannot rehearse',
      'Add the server from the agentic-setup skill (assets/mcp.json).',
    );
  }
}

function checkPaths(config) {
  const { paths } = config;
  const needed = [
    ['seedSpec', 'FAIL', 'the planner and the generator start from it'],
    ['exploreSpec', 'WARN', 'the exploratory tester and /cover-spec open it'],
    ['featureTests', 'WARN', 'the writers create feature folders in it'],
    ['featureSpecs', 'WARN', 'the planner writes scenarios in it'],
  ];
  for (const [key, level, why] of needed) {
    if (has(paths[key])) report('PASS', `paths.${key}`, paths[key]);
    else report(level, `paths.${key}`, `${paths[key]} does not exist; ${why}`, `Create it, or set paths.${key}.`);
  }
  const template = path.posix.join(paths.specTemplates, 'feature-spec.md');
  if (has(template)) report('PASS', 'spec templates', template);
  else report('WARN', 'spec templates', `${template} does not exist`, 'Copy the agentic-testing skill templates.');
}

/** `npm run x`, `pnpm x`, `yarn x`: the script must exist. Any other command is taken as it is. */
function checkCommands(config) {
  const scripts = readJson('package.json')?.scripts ?? {};
  for (const [name, command] of Object.entries(config.commands)) {
    if (command === null) continue;
    const script = /^(?:npm run|pnpm(?: run)?|yarn(?: run)?|bun run)\s+([\w:.-]+)/.exec(command)?.[1];
    if (!script || script in scripts) report('PASS', `commands.${name}`, command);
    else {
      const optional = name === 'mutationAudit';
      report(
        optional ? 'WARN' : 'FAIL',
        `commands.${name}`,
        `package.json has no "${script}" script${optional ? '; /audit cannot run' : ''}`,
        `Add the script, or set commands.${name}.`,
      );
    }
  }
}

/** Plugins that .claude/settings.json turns on from a marketplace in a folder, such as the npm package. */
function folderPlugins() {
  const settings = readJson('.claude/settings.json');
  return Object.entries(settings?.enabledPlugins ?? {}).flatMap(([id, on]) => {
    const [name, marketplace] = id.split('@');
    const source = settings?.extraKnownMarketplaces?.[marketplace]?.source;
    if (on === false || source?.source !== 'directory' || typeof source.path !== 'string') return [];
    return [{ name, folder: path.posix.join(source.path, 'plugins', name) }];
  });
}

function checkPlugins() {
  for (const { name, folder } of folderPlugins()) {
    if (path.isAbsolute(folder)) {
      report('WARN', `plugin ${name}`, `${folder} is an absolute path`, 'Use a path inside the repository.');
    } else if (has(path.posix.join(folder, '.claude-plugin/plugin.json'))) {
      report('PASS', `plugin ${name}`, folder);
    } else {
      report(
        'FAIL',
        `plugin ${name}`,
        `${folder} does not exist, so its agents and hooks do not load`,
        'Run npm ci, or correct the name or the marketplace path in .claude/settings.json.',
      );
    }
  }
}

function checkSkills(config) {
  const folders = [
    '.claude/skills',
    '.agents/skills',
    ...folderPlugins().map(({ folder }) => path.posix.join(folder, 'skills')),
  ];
  const named = [
    ['project.conventionsSkill', config.project.conventionsSkill],
    ['project.environmentsSkill', config.project.environmentsSkill],
    ['practices.scenarioStyle', config.practices.scenarioStyle],
    ['practices.specSource', config.practices.specSource],
    ...config.integrations.map(name => ['integrations', name]),
  ];
  for (const [key, name] of named) {
    if (name === null) {
      if (key.startsWith('project.')) {
        report('WARN', key, 'not set; the agents follow AGENTS.md only', `Write a short skill and name it in ${key}.`);
      }
    } else if (folders.some(dir => has(path.posix.join(dir, name, 'SKILL.md')))) {
      report('PASS', key, name);
    } else {
      report(
        'WARN',
        key,
        `'${name}' is not in this repository's skills`,
        'Check that an installed plugin provides it.',
      );
    }
  }
  if (has('AGENTS.md') || has('CLAUDE.md'))
    report('PASS', 'repository rules', has('AGENTS.md') ? 'AGENTS.md' : 'CLAUDE.md');
  else report('WARN', 'repository rules', 'no AGENTS.md or CLAUDE.md', "Write one with the suite's own rules.");
}

function checkMutationFixture(config) {
  const dir = path.join(root, config.paths.uiSources);
  if (!existsSync(dir)) return;
  const found = readdirSync(dir, { recursive: true, withFileTypes: true }).some(
    entry =>
      entry.isFile() &&
      /\.[cm]?[jt]s$/.test(entry.name) &&
      readFileSync(path.join(entry.parentPath, entry.name), 'utf8').includes('PW_MUTANT'),
  );
  if (found) report('PASS', 'mutation fixture', `found under ${config.paths.uiSources}`);
  else {
    report(
      'WARN',
      'mutation fixture',
      `nothing under ${config.paths.uiSources} reads PW_MUTANT; /audit cannot run`,
      'See references/mutation-fixture.md in the agentic-setup skill.',
    );
  }
}

function checkSafety(config) {
  if (config.project.productionHosts.length > 0) {
    report('PASS', 'production guard', config.project.productionHosts.join(', '));
  } else {
    report(
      'WARN',
      'production guard',
      'project.productionHosts is empty; only commands with the word "prod" or "production" are refused',
      'List the production host names.',
    );
  }

  const ignored = rel => spawnSync('git', ['check-ignore', '-q', rel], { cwd: root }).status;
  for (const [key, rel] of [
    ['paths.authState', path.posix.join(config.paths.authState, 'state.json')],
    ['paths.workflowLedger', config.paths.workflowLedger],
    ['paths.evidence', config.paths.evidence],
  ]) {
    const status = ignored(rel);
    if (status === 0) report('PASS', `${key} is ignored by git`, rel);
    else if (status === 1) {
      report(
        key === 'paths.authState' ? 'FAIL' : 'WARN',
        `${key} is ignored by git`,
        `${rel} is not`,
        'Add it to .gitignore.',
      );
    }
  }

  if (config.paths.workflowLedger.startsWith('.claude/')) {
    report(
      'WARN',
      'paths.workflowLedger',
      'is under .claude/, where Claude Code asks before every write and refuses in unattended runs',
      `Move it, for example to ${DEFAULTS.paths.workflowLedger}.`,
    );
  }

  const settings = readJson('.claude/settings.json');
  const registered = JSON.stringify(settings?.hooks ?? {}).includes('pre-tool-guard.mjs');
  const pluginOn = Object.entries(settings?.enabledPlugins ?? {}).some(
    ([name, on]) => name.startsWith('pw-agentic-core@') && on !== false,
  );
  if (registered && pluginOn) {
    report(
      'WARN',
      'hooks',
      'registered in settings.json and by the plugin, so each runs twice',
      'Remove the settings.json copy.',
    );
  }
}

const major = Number(process.versions.node.split('.')[0]);
if (major >= 22) report('PASS', 'node', process.versions.node);
else report('FAIL', 'node', `${process.versions.node} is too old`, 'Use Node.js 22 or later.');

const config = checkConfig();
checkPlaywright(config);
checkRetiredAgents();
checkPaths(config);
checkCommands(config);
checkPlugins();
checkSkills(config);
checkMutationFixture(config);
checkSafety(config);

const count = level => results.filter(r => r.level === level).length;
if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ ready: count('FAIL') === 0, results }, null, 2));
} else {
  for (const { level, check, detail, fix } of results) {
    console.log(`${level}  ${check}: ${detail}${fix ? `\n      ${fix}` : ''}`);
  }
  console.log(`\n${count('PASS')} passed, ${count('WARN')} warnings, ${count('FAIL')} failed.`);
}
process.exit(count('FAIL') === 0 ? 0 : 1);
