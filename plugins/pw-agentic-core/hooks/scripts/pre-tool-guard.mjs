#!/usr/bin/env node
// PreToolUse: shared safety checks plus optional per-agent scopes.
// Folders and commands come from agentic.config.json, so the same rules fit any repo.
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import path from 'node:path';
import {
  asDir,
  defaultConfig,
  escapeRegExp,
  loadConfig,
  productionHostPattern,
  specFeature,
} from '../../lib/agentic-config.mjs';
import { hiddenFailure, predictChange, specProblem } from '../../lib/change-rules.mjs';
import { parseCommand, splitAssignments, stageProblem, targetsProduction } from '../../lib/shell-words.mjs';

const SHELL_TOOLS = new Set(['Bash', 'Monitor', 'PowerShell', 'Shell', 'run_terminal_command']);
const READ_TOOLS = new Set(['Read', 'read_file', 'view_file']);
const SEARCH_TOOLS = new Set(['Grep', 'grep']);
const WRITE_TOOLS = new Set([
  'Edit',
  'MultiEdit',
  'Write',
  'Delete',
  'NotebookEdit',
  'StrReplace',
  'search_replace',
  'write',
  'delete_file',
]);

function readConfig(root) {
  try {
    return loadConfig(root).config;
  } catch (error) {
    // The shell and secret checks below still apply. guard-edit.mjs refuses edits
    // until the config is fixed, so falling back here cannot widen a write scope.
    process.stderr.write(`pre-tool-guard: ${error.message}; using kit defaults.\n`);
    return defaultConfig();
  }
}

const commandPattern = command => new RegExp(`^${escapeRegExp(command.trim())}(?=\\s|$)`);

function buildPolicies(config) {
  const { paths, commands } = config;
  // What changed is often the best clue. stageProblem() refuses the flags that write a file.
  const readGit = /^git (status|diff|log|show|ls-files|rev-parse|merge-base|blame)(?=\s|$)/;
  const readCommands = /^(head|tail|wc|sort|cut|grep|rg|ls|cat|uniq)\b/;
  const exploreSeed = new RegExp(`^npx playwright test\\b.*\\b${escapeRegExp(paths.exploreSpec)}\\b.*--debug=cli\\b`);

  // Specs and feature tests, plus the UI or API tree that agent actually owns, plus any
  // shared test folders the repository lists for cross-cutting slices.
  // A protected path inside those trees is still refused by guard-edit.mjs.
  const shared = paths.sharedTests.map(asDir);
  const roots = (...keys) => [...keys.map(key => asDir(paths[key])), ...shared];
  const configuredSpecs = asDir(paths.featureSpecs);
  const configuredCommands = Object.entries(commands)
    .filter(([name]) => name !== 'agentic' && name !== 'format') // The hook runs the formatter.
    .map(([, command]) => commandPattern(command));
  // No agent may approve a scenario or accept a finding: those are the user's.
  const agentic = (...subcommands) =>
    new RegExp(`^${escapeRegExp(commands.agentic.trim())}\\s+(?:${subcommands.join('|')})(?=\\s|$)`);
  configuredCommands.push(agentic('status', 'show', 'prove', 'measure', 'classify', 'gate'));

  // Only the planner writes feature specs: no writer may edit what judges its test.
  // `tests: true` also refuses constructs that hide a failure.
  const agents = {
    'playwright-test-reviewer': { write: null, shell: 'readonly' },
    'playwright-test-planner': { write: configuredSpecs, shell: 'none' },
    // From the optional explore plugin.
    'playwright-exploratory-tester': { write: asDir(paths.explorationReports), shell: 'playwright-cli' },
    // It decides who is at fault, so it cannot change a test: only a mutation audit's report.
    'playwright-test-investigator': { write: asDir(paths.mutationReports), shell: 'investigate' },
    'playwright-test-generator': {
      write: roots('featureTests', 'uiSources'),
      tests: true,
      shell: 'playwright-test',
    },
    'playwright-api-tester': {
      write: roots('featureTests', 'apiSources'),
      tests: true,
      shell: 'api-test',
    },
  };

  const profiles = {
    none: [],
    readonly: [
      readGit,
      commandPattern(commands.lint),
      commandPattern(commands.typecheck),
      commandPattern(commands.specCheck),
      // Not `prove`: the reviewer does not run tests.
      agentic('status', 'show', 'gate'),
      /^npx (tsc --noEmit|oxlint)\b/,
      /^npx playwright test\b.*\s--list\b/,
      readCommands,
    ],
    'playwright-cli': [
      /^npx playwright cli\b/,
      exploreSeed,
      /^curl\b/,
      /^gh issue (list|view|create|comment)\b/,
      readCommands,
    ],
    // Every command the repo listed, plus one Playwright invocation.
    // stageProblem() refuses snapshot updates, added retries and other write-shaped flags.
    // No `npx playwright cli`: the generator's browser is the playwright-test MCP server.
    'playwright-test': [
      ...configuredCommands,
      /^npx playwright test\b/,
      readGit,
      readCommands,
    ],
    'api-test': [...configuredCommands, /^npx playwright test\b/, readGit, readCommands],
    // Diagnoses, so it runs tests and reads issues, but files none.
    investigate: [
      ...configuredCommands,
      /^npx playwright test\b/,
      /^npx playwright cli\b/,
      /^gh issue (list|view)\b/,
      /^curl\b/, // Read-only, like the explorer's: is the application up?
      readGit,
      readCommands,
    ],
  };

  const auth = escapeRegExp(asDir(paths.authState));
  return {
    agents,
    profiles,
    authInCommand: new RegExp(`(^|[\\s'"/=])${auth}`),
    authInPath: new RegExp(`(^|/)${auth}`),
    productionHost: productionHostPattern(config.project.productionHosts),
    specs: configuredSpecs,
    featureOf: file => specFeature(paths, file),
    approvals: asDir(paths.approvals),
    issueRepository: config.project.issueRepository,
  };
}

const deny = reason => {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'deny',
        permissionDecisionReason: `${reason} (pre-tool-guard.mjs)`,
      },
    }),
  );
  process.exit(0);
};

function readInput() {
  try {
    return JSON.parse(readFileSync(0, 'utf8'));
  } catch {
    deny('Could not parse hook input; refusing the tool call.');
  }
}

function blankQuotedText(command) {
  return command.replace(/'[^']*'|"(?:\\.|[^"\\])*"/g, '""');
}

function resolveForCheck(root, rawPath) {
  const absolute = path.resolve(root, rawPath);
  let existing = absolute;
  const remainder = [];

  while (!existsSync(existing)) {
    const parent = path.dirname(existing);
    if (parent === existing) break;
    remainder.unshift(path.basename(existing));
    existing = parent;
  }

  const realExisting = realpathSync(existing);
  return path.join(realExisting, ...remainder);
}

function isInside(root, target) {
  const relative = path.relative(root, target);
  return relative !== '' && !relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative);
}

const input = readInput();
const toolName = input.tool_name ?? '';
const toolInput = input.tool_input ?? {};
// Claude sends agent_type. Grok sends subagentType on the subagent's own events.
// An agent loaded from a plugin may arrive as `<plugin>:<agent>`; scope it by the agent name.
const agent = String(input.agent_type ?? input.subagent_type ?? input.subagentType ?? '')
  .split(':')
  .pop();

const root = realpathSync(process.env.CLAUDE_PROJECT_DIR ?? input.cwd ?? process.cwd());
const {
  agents: AGENT_POLICIES,
  profiles: SHELL_PROFILES,
  authInCommand,
  authInPath,
  productionHost,
  specs,
  featureOf,
  approvals,
  issueRepository,
} = buildPolicies(readConfig(root));
const policy = AGENT_POLICIES[agent];

/** The ids with an approval record for one feature spec. */
function approvedIds(spec) {
  const feature = featureOf(spec);
  if (feature === null) return new Set();
  const file = path.join(root, approvals, `${feature}.json`);
  if (!existsSync(file)) return new Set();
  try {
    return new Set(Object.keys(JSON.parse(readFileSync(file, 'utf8')).scenarios));
  } catch {
    return deny(`The approvals file for '${spec}' cannot be read, so its approved scenarios are unknown.`);
  }
}

// Shared shell protections apply to every agent.
if (SHELL_TOOLS.has(toolName) && typeof toolInput.command === 'string') {
  const command = toolInput.command.replace(/\\\r?\n\s*/g, ' ').trim();
  const bare = blankQuotedText(command);

  // Quoted text is ignored (a commit named in a search pattern is fine), except where a
  // shell runs it, as in `bash -c "..."` or `eval "..."`.
  const gitWrite =
    /(^|[;&|("'\n])\s*(?:(?:[A-Z_][A-Z0-9_]*=\S*|env|command|exec|sudo)\s+)*git(?:\s+(?:-[cC]\s+\S+|--?[\w-]+(?:=\S+)?))*\s+(commit|push)(?![\w-])/;
  const runsQuotedText = /(^|[\s;&|(])(?:(?:ba|z|da)?sh\s+(?:-\w+\s+)*-\w*c|eval)\b/.test(bare);
  if (gitWrite.test(bare) || (runsQuotedText && gitWrite.test(command))) {
    deny('Git commit and push must be performed manually.');
  }
  // Double quotes do not stop a substitution: `echo "$(git push)"` pushes.
  const substituted = (command.match(/\\.|'[^']*'|"(?:\\.|[^"\\])*"/g) ?? []).filter(text => text.startsWith('"'));
  if (substituted.some(text => /(?:\$\(|`)\s*git\b[^)`]*\s(?:commit|push)(?![\w-])/.test(text))) {
    deny('Git commit and push must be performed manually.');
  }

  const { stages, unsafe } = parseCommand(command);

  if (productionHost?.test(command) && /\b(playwright|curl|wget|test|\w*URL)\b/i.test(command)) {
    deny('This command names a host in project.productionHosts.');
  }

  // Either order: `--project=prod`, `BASE_URL=... test:prod` and `prod ... --project` all count.
  if (/\b(prod|production)\b/i.test(bare) && /--project\b|PW_ENV\b|ENV\b|BASE_URL\b|test:/i.test(bare)) {
    deny('Tests must not target production.');
  }
  if (targetsProduction(stages)) {
    deny('Tests must not target production.');
  }

  if (/(^|[\s'"/=])\.env\.(?!example\b)[\w.-]+/.test(command) || authInCommand.test(command)) {
    deny('Do not read or modify local environment secrets or Playwright auth state.');
  }

  if (policy) {
    const allowed = SHELL_PROFILES[policy.shell] ?? [];
    if (unsafe) deny(`${agent} shell command contains ${unsafe}.`);
    for (const stage of stages) {
      const line = splitAssignments(stage).argv.join(' ');
      if (!allowed.some(pattern => pattern.test(line))) {
        deny(`${agent} shell command is outside its '${policy.shell}' scope.`);
      }
      const problem = stageProblem(stage, { issueRepository });
      if (problem) deny(`${agent}: ${problem}.`);
    }
  }
}

if (READ_TOOLS.has(toolName)) {
  // read_file uses target_file. Claude's Read tool uses file_path.
  const rawPath = toolInput.file_path ?? toolInput.target_file ?? toolInput.path;
  if (typeof rawPath === 'string') {
    const normalized = rawPath.split(path.sep).join('/');
    if (/(^|\/)\.env\.(?!example$)[^/]+$/.test(normalized) || authInPath.test(normalized)) {
      deny('Reading local secrets or Playwright auth state is blocked.');
    }
  }
}

if (SEARCH_TOOLS.has(toolName)) {
  // A search prints the lines it matches, so searching a secret file reads it.
  const where = String(toolInput.path ?? '')
    .split(path.sep)
    .join('/');
  const glob = String(toolInput.glob ?? '');
  const namesSecret = text => /(^|[/{,])\.env(\.(?!example\b)|\*)/.test(text);
  if (namesSecret(where) || namesSecret(glob) || authInPath.test(`${where}/`) || authInPath.test(glob)) {
    deny('Searching local secrets or Playwright auth state is blocked.');
  }
}

// Browser navigation through any MCP server, whatever name it is registered under.
if (/^mcp__.+__browser_(navigate|tabs)$/.test(toolName) && productionHost?.test(String(toolInput.url ?? ''))) {
  deny('This URL is on a host in project.productionHosts.');
}

if (WRITE_TOOLS.has(toolName)) {
  if (policy?.write === null) {
    deny(`${agent} is read-only and may not modify files.`);
  }

  const paths = [
    toolInput.file_path,
    toolInput.target_file,
    toolInput.path,
    toolInput.notebook_path,
    ...(Array.isArray(toolInput.edits)
      ? toolInput.edits.map(edit => edit?.file_path ?? edit?.target_file ?? edit?.path)
      : []),
  ].filter(value => typeof value === 'string');

  if (paths.length === 0) {
    deny('Write blocked: could not identify the target file.');
  }

  for (const rawPath of paths) {
    let target;
    try {
      target = resolveForCheck(root, rawPath);
    } catch {
      deny(`Write blocked: could not safely resolve '${rawPath}'.`);
    }

    if (!isInside(root, target)) {
      deny(`Write blocked: '${rawPath}' resolves outside the repository.`);
    }

    if (policy?.write) {
      const relative = path.relative(root, target).split(path.sep).join('/');
      const prefixes = (Array.isArray(policy.write) ? policy.write : [policy.write]).map(dir =>
        dir.endsWith('/') ? dir : `${dir}/`,
      );

      if (!prefixes.some(prefix => relative.startsWith(prefix))) {
        deny(`${agent} may only write under ${prefixes.map(prefix => `'${prefix}'`).join(', ')}.`);
      }

      const inSpecs = relative.startsWith(specs);
      if (inSpecs || policy.tests) {
        const change = predictChange(toolInput, target);
        if (change.error) deny(`Write blocked: ${change.error}. Read '${relative}' again and use its exact text.`);
        if (inSpecs) {
          const problem = specProblem(change.before, change.after, approvedIds(relative));
          if (problem) deny(`${agent} ${problem}.`);
        } else {
          const added = hiddenFailure(change.before, change.after);
          if (added) deny(`${agent} may not add ${added}: it hides a failure instead of fixing it.`);
        }
      }
    }
  }
}
