#!/usr/bin/env node
// PreToolUse: block edits to generated, protected, secret and output files.
// Built-in rules apply to every repo; agentic.config.json adds the repo's own
// (`protectedPaths`) and names its Playwright auth folder (`paths.authState`).
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { CONFIG_FILE, asDir, escapeRegExp, globToRegExp, loadConfig } from '../../lib/agentic-config.mjs';

const BUILT_IN = [
  {
    pattern: /^\.github\/workflows\/.*\.lock\.yml$/,
    reason: 'compiled workflow; edit its source instead',
  },
  {
    pattern: /^\.env(?!.*\.example$)/,
    reason: 'local environment configuration or secrets',
  },
  {
    pattern: /^(test-results|playwright-report|blob-report)\//,
    reason: 'generated test output',
  },
];

const deny = reason => {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'deny',
        permissionDecisionReason: `${reason} (guard-edit.mjs)`,
      },
    }),
  );
  process.exit(0);
};

let input;
try {
  input = JSON.parse(readFileSync(0, 'utf8'));
} catch {
  deny('Could not parse hook input; refusing the edit.');
}

const toolInput = input.tool_input ?? {};
const paths = [
  toolInput.file_path,
  toolInput.target_file,
  toolInput.path,
  toolInput.notebook_path,
  ...(Array.isArray(toolInput.edits)
    ? toolInput.edits.map(edit => edit?.file_path ?? edit?.target_file ?? edit?.path)
    : []),
].filter(value => typeof value === 'string');

if (paths.length === 0) process.exit(0);

const root = realpathSync(process.env.CLAUDE_PROJECT_DIR ?? input.cwd ?? process.cwd());

// A broken config must not silently drop the repo's protections: refuse every edit
// except the one that repairs the config file itself.
let PROTECTED = BUILT_IN;
let configError = null;
try {
  const { config } = loadConfig(root);
  PROTECTED = [
    ...BUILT_IN,
    {
      pattern: new RegExp(`^${escapeRegExp(asDir(config.paths.authState))}`),
      reason: 'Playwright authentication cache',
    },
    {
      pattern: new RegExp(`^${escapeRegExp(asDir(config.paths.approvals))}`),
      reason: 'approval records; only `agentic approve`, `revoke` and `accept` write them, for the user',
    },
    ...config.protectedPaths.map(({ glob, reason }) => ({ pattern: globToRegExp(glob), reason })),
  ];
} catch (error) {
  configError = error.message;
}

for (const rawPath of paths) {
  const absolute = path.resolve(root, rawPath);
  let resolved;

  try {
    // Resolve existing symlinks in the target or its nearest existing parent.
    let existing = absolute;
    const remainder = [];

    while (!existsSync(existing)) {
      const parent = path.dirname(existing);
      if (parent === existing) break;
      remainder.unshift(path.basename(existing));
      existing = parent;
    }

    resolved = path.join(realpathSync(existing), ...remainder);
  } catch {
    deny(`Cannot safely resolve edit target '${rawPath}'.`);
  }

  const relative = path.relative(root, resolved).split(path.sep).join('/');
  if (!relative || relative === '..' || relative.startsWith('../') || path.isAbsolute(relative)) {
    deny(`Edit target '${rawPath}' resolves outside the repository.`);
  }

  if (configError && relative !== CONFIG_FILE) {
    deny(`${configError}. Fix ${CONFIG_FILE} before editing other files.`);
  }

  const match = PROTECTED.find(({ pattern }) => pattern.test(relative));
  if (match) {
    deny(`Do not edit '${relative}': ${match.reason}.`);
  }
}
