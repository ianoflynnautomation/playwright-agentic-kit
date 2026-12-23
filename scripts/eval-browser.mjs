#!/usr/bin/env node
/**
 * Run the evals that need a real browser.
 *
 *   npm run eval:browser                          every case in evals/browser/cases, once
 *   npm run eval:browser -- --case <name>         one case; other `claude plugin eval` options pass through
 *   npm run eval:browser -- --prepare             build the workspaces and stop: no model, no cost
 *
 * A normal eval run starts in an empty folder: no node_modules, no browser and no
 * playwright-test server. This script builds evals/.browser/ (gitignored) with all three:
 *
 * - a workspace per case: the reference shop, evals/browser/shop/, the case's overlay/, the
 *   kit's tools, a copy of Playwright, and the path of this machine's Chromium
 * - a copy of the core plugin that starts the playwright-test MCP server. A plugin's server
 *   gets a longer tool name, so the copy's agents list the tools under that name. Nothing
 *   else differs, and the plugin teams install is not changed.
 *
 * Shell commands run in the eval runner's sandbox. The MCP server and its browser do not: they
 * run as you, on http://localhost:4317.
 */
import { spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = path.join(KIT, 'evals', 'browser');
const OUT = path.join(KIT, 'evals', '.browser');
const PLUGIN = path.join(OUT, 'plugin');
const CORE = path.join(KIT, 'plugins', 'pw-agentic-core');
const SERVER = 'playwright-test';
const TOOL_PREFIX = `mcp__plugin_pw-agentic-core_${SERVER}__`;

function stop(message) {
  console.error(`eval-browser: ${message}`);
  process.exit(1);
}

/**
 * The headless shell installed beside Chromium, which is what Playwright runs headless anyway.
 * Full Chromium opens a Unix socket at startup, and the eval sandbox denies that on Linux.
 */
function headlessShell(chromium) {
  const [, root, revision] = /^(.*)[\\/]chromium-(\d+)[\\/]/.exec(chromium) ?? [];
  const dir = root && path.join(root, `chromium_headless_shell-${revision}`);
  if (!dir || !existsSync(dir)) return stop('no headless shell. Run: npx playwright install chromium');
  const found = readdirSync(dir, { recursive: true }).find(file =>
    /^(chrome-headless-shell|headless_shell)(\.exe)?$/.test(path.basename(file)),
  );
  return found ? path.join(dir, found) : stop(`no headless shell in ${dir}`);
}

/** Playwright from evals/browser/, or from any parent folder of the kit. */
function findPlaywright() {
  const require = createRequire(path.join(SOURCE, 'package.json'));
  try {
    const packages = {};
    for (const name of ['@playwright/test', 'playwright', 'playwright-core']) {
      packages[name] = path.dirname(require.resolve(`${name}/package.json`));
    }
    return { packages, executablePath: headlessShell(require('@playwright/test').chromium.executablePath()) };
  } catch {
    return stop('Playwright is not installed. Run: npm install --prefix evals/browser');
  }
}

const { packages, executablePath } = findPlaywright();
if (!existsSync(executablePath)) {
  stop(`no Chromium at ${executablePath}. Run: npx playwright install chromium`);
}

rmSync(OUT, { recursive: true, force: true });
cpSync(CORE, PLUGIN, { recursive: true, filter: src => src !== path.join(CORE, 'evals') });
const agents = path.join(PLUGIN, 'agents');
for (const file of readdirSync(agents)) {
  const target = path.join(agents, file);
  writeFileSync(target, readFileSync(target, 'utf8').replaceAll(`mcp__${SERVER}__`, TOOL_PREFIX));
}
writeFileSync(
  path.join(PLUGIN, '.mcp.json'),
  JSON.stringify({
    mcpServers: {
      [SERVER]: {
        command: 'npx',
        args: ['playwright', 'run-test-mcp-server', '--config', 'playwright.config.ts', '--headless'],
        env: { PW_AGENT_SEED: 'true' },
      },
    },
  }),
);

const cases = readdirSync(path.join(SOURCE, 'cases'));
for (const name of cases) {
  const workspace = path.join(OUT, 'workspaces', name);
  const from = path.join(SOURCE, 'cases', name);
  const notOutput = src =>
    !['node_modules', 'test-results', 'playwright-report', '.kit-tools'].includes(path.basename(src));
  cpSync(path.join(KIT, 'evals', 'reference-shop'), workspace, { recursive: true, filter: notOutput });
  cpSync(path.join(SOURCE, 'shop'), workspace, { recursive: true });
  if (existsSync(path.join(from, 'overlay'))) cpSync(path.join(from, 'overlay'), workspace, { recursive: true });
  cpSync(path.join(KIT, 'packages', 'agentic-tools'), path.join(workspace, '.kit-tools'), { recursive: true });
  writeFileSync(path.join(workspace, '.kit-tools', 'browser.json'), JSON.stringify({ executablePath }));
  for (const [id, dir] of Object.entries(packages)) {
    cpSync(dir, path.join(workspace, 'node_modules', id), { recursive: true, dereference: true });
  }
  mkdirSync(path.join(workspace, 'node_modules', '.bin'));

  const target = path.join(PLUGIN, 'evals', name);
  mkdirSync(target, { recursive: true });
  cpSync(path.join(from, 'graders'), path.join(target, 'graders'), { recursive: true });
  cpSync(path.join(from, 'prompt.md'), path.join(target, 'prompt.md'));
  writeFileSync(
    path.join(target, 'case.yaml'),
    `schema_version: '1.1'\nname: ${name}\ncontext:\n  scaffold_script: scaffold.sh\n`,
  );
  const scaffold = path.join(target, 'scaffold.sh');
  writeFileSync(
    scaffold,
    [
      '#!/usr/bin/env bash',
      '# The baseline is recorded in the throwaway eval workspace, never in this repository.',
      'set -euo pipefail',
      `cp -R '${workspace}/.' .`,
      'ln -s ../playwright/cli.js node_modules/.bin/playwright',
      'git init -q',
      'git add -A',
      'git -c user.name=eval -c user.email=eval@example.invalid commit -qm "reference shop baseline"',
      '',
    ].join('\n'),
  );
  chmodSync(scaffold, 0o755);
}
console.log(`eval-browser: ${cases.length} workspaces ready, Chromium at ${executablePath}`);
const args = process.argv.slice(2);
if (args.includes('--prepare')) process.exit(0);

const defaults = {
  '--max-cost-usd': '10',
  '--ablation': 'none',
  // One at a time: every case serves its own shop on the same port.
  '-j': '1',
  '--output-dir': path.join(KIT, 'evals', 'results', 'browser'),
};
const missing = Object.entries(defaults).flatMap(([flag, value]) => (args.includes(flag) ? [] : [flag, value]));
// On Linux the sandbox can leave a run's workspace read-only when it is under /tmp (seen in a dev
// container), and Playwright then cannot write test-results/. Under the home folder it can.
const runs = path.join(homedir(), '.cache', 'pw-agentic-evals');
const env = { ...process.env };
if (process.platform === 'linux') {
  mkdirSync(runs, { recursive: true });
  env.TMPDIR = runs;
}
const run = spawnSync(
  'claude',
  [
    ...[
      'plugin',
      'eval',
      PLUGIN,
      '--scaffold',
      '--trust-plugin',
      '--no-publish',
      '--mocks',
      'off',
      ...missing,
      ...args,
    ],
    ...['--allow-tools', 'Read', 'Glob', 'Grep', 'Skill', 'Edit', 'Write', 'Agent', 'Bash', `${TOOL_PREFIX}*`],
  ],
  { cwd: KIT, stdio: 'inherit', env },
);
process.exit(run.status ?? 1);
