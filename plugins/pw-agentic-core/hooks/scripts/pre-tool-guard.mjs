#!/usr/bin/env node
// PreToolUse: shared safety checks plus optional per-agent scopes.
// Folders and commands come from agentic.config.json, so the same rules fit any repo.
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { asDir, defaultConfig, escapeRegExp, loadConfig } from '../../lib/agentic-config.mjs';

const SHELL_TOOLS = new Set(['Bash', 'Shell', 'run_terminal_command']);
const READ_TOOLS = new Set(['Read', 'read_file', 'view_file']);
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

const commandPattern = command => new RegExp(`^${escapeRegExp(command.trim())}\\b`);

function buildPolicies(config) {
  const { paths, commands } = config;
  const readCommands = /^(head|tail|wc|sort|cut|grep|rg|ls|cat|uniq)\b/;
  const exploreSeed = new RegExp(`^npx playwright test\\b.*\\b${escapeRegExp(paths.exploreSpec)}\\b.*--debug=cli\\b`);

  // Specs and feature tests, plus the UI or API tree that agent actually owns, plus any
  // shared test folders the repository lists for cross-cutting slices.
  // A protected path inside those trees is still refused by guard-edit.mjs.
  const shared = paths.sharedTests.map(asDir);
  const roots = (...keys) => [...keys.map(key => asDir(paths[key])), ...shared];
  const featureAndUi = roots('featureTests', 'featureSpecs', 'uiSources');
  const featureAndApi = roots('featureTests', 'featureSpecs', 'apiSources');
  const configuredCommands = Object.values(commands).map(commandPattern);

  const agents = {
    'playwright-test-reviewer': { write: null, shell: 'readonly' },
    'playwright-test-planner': { write: asDir(paths.featureSpecs), shell: 'none' },
    'playwright-exploratory-tester': { write: asDir(paths.explorationReports), shell: 'playwright-cli' },
    'playwright-mutation-auditor': { write: asDir(paths.mutationReports), shell: 'mutation-audit' },
    'playwright-test-generator': { write: featureAndUi, shell: 'playwright-test' },
    'playwright-api-tester': { write: featureAndApi, shell: 'api-test' },
    'playwright-test-healer': { write: featureAndUi, shell: 'healer' },
    'playwright-flake-hunter': {
      write: roots('featureTests', 'featureSpecs', 'uiSources', 'apiSources'),
      shell: 'playwright-test',
    },
  };

  const profiles = {
    none: [],
    readonly: [
      /^git (status|diff|log|show|ls-files|rev-parse|merge-base|blame)\b/,
      commandPattern(commands.lint),
      commandPattern(commands.typecheck),
      commandPattern(commands.specCheck),
      /^npx (tsc --noEmit|oxlint)\b/,
      /^npx playwright test\b.*\s--list\b/,
      readCommands,
    ],
    'playwright-cli': [
      /^npx playwright cli\b/,
      exploreSeed,
      /^curl -s\b(?!.*\s(-X|--request|-d|--data\S*|-F|--form|-T|--upload-file)\b)/,
      /^gh issue (list|view|create|comment)\b/,
      readCommands,
    ],
    'mutation-audit': [
      commandPattern(commands.mutationAudit),
      /^npx playwright cli\b/,
      exploreSeed,
      /^npx playwright test\b/,
      readCommands,
    ],
    // Every command the repo listed, plus one Playwright invocation.
    // `--update-snapshots` and other write-shaped flags are refused for a scoped agent.
    'playwright-test': [...configuredCommands, /^npx playwright test\b/, /^npx playwright cli\b/, readCommands],
    'api-test': [...configuredCommands, /^npx playwright test\b/, readCommands],
    healer: [
      ...configuredCommands,
      /^npx playwright test\b/,
      /^npx playwright cli\b/,
      /^gh issue (list|view|create|comment)\b/,
      readCommands,
    ],
  };

  const auth = escapeRegExp(asDir(paths.authState));
  return {
    agents,
    profiles,
    authInCommand: new RegExp(`(^|[\\s'"/=])${auth}`),
    authInPath: new RegExp(`(^|/)${auth}`),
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
const { agents: AGENT_POLICIES, profiles: SHELL_PROFILES, authInCommand, authInPath } = buildPolicies(readConfig(root));
const policy = AGENT_POLICIES[agent];

// Shared shell protections apply to every agent.
if (SHELL_TOOLS.has(toolName) && typeof toolInput.command === 'string') {
  const command = toolInput.command.replace(/\\\r?\n\s*/g, ' ').trim();
  const bare = blankQuotedText(command);

  if (/(^|[;&|(\n])\s*(?:[A-Z_][A-Z0-9_]*=\S*\s+)*git(?:\s+-[cC]\s+\S+)?\s+(commit|push)\b/.test(bare)) {
    deny('Git commit and push must be performed manually.');
  }

  // Either order: `--project=prod`, `BASE_URL=... test:prod` and `prod ... --project` all count.
  if (/\b(prod|production)\b/i.test(bare) && /--project\b|PW_ENV\b|ENV\b|BASE_URL\b|test:/i.test(bare)) {
    deny('Tests must not target production.');
  }

  if (/(^|[\s'"/=])\.env\.(?!example\b)[\w.-]+/.test(command) || authInCommand.test(command)) {
    deny('Do not read or modify local environment secrets or Playwright auth state.');
  }

  if (policy) {
    const allowed = SHELL_PROFILES[policy.shell] ?? [];
    const unsafeSyntax = /[;&><`\n]|\$\(|--fix\b|--write\b|--update-snapshots\b|--output\b|--pre\b|\s-o\b/;
    const stages = bare
      .replace(/\s-o \/dev\/null\b/g, '')
      .split('|')
      .map(stage => stage.trim().replace(/^(?:[A-Z_][A-Z0-9_]*=\S*\s+)*/, ''));

    if (
      allowed.length === 0 ||
      !command ||
      unsafeSyntax.test(bare) ||
      !stages.every(stage => allowed.some(pattern => pattern.test(stage)))
    ) {
      deny(`${agent} shell command is outside its '${policy.shell}' scope.`);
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
    }
  }
}
