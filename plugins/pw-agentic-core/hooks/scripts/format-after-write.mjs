#!/usr/bin/env node
// PostToolUse: format files changed by successful file-write tools.
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { loadConfig } from '../../lib/agentic-config.mjs';

let input;
try {
  input = JSON.parse(readFileSync(0, 'utf8'));
} catch {
  process.exit(0);
}

const toolInput = input.tool_input ?? {};
const paths = [
  toolInput.file_path,
  toolInput.target_file,
  toolInput.path,
  ...(Array.isArray(toolInput.edits)
    ? toolInput.edits.map(edit => edit?.file_path ?? edit?.target_file ?? edit?.path)
    : []),
].filter(value => typeof value === 'string');

const root = realpathSync(process.env.CLAUDE_PROJECT_DIR ?? input.cwd ?? process.cwd());
const targets = [...new Set(paths)]
  .map(file => path.resolve(root, file))
  .filter(file => existsSync(file))
  .filter(file => {
    const relative = path.relative(root, file);
    return relative && !relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative);
  })
  .filter(file => /\.(ts|tsx|mts|cts|js|jsx|mjs|cjs|json|md|yml|yaml)$/.test(file));

if (targets.length === 0) process.exit(0);

function configured() {
  try {
    return loadConfig(root).config.commands.format;
  } catch {
    return null; // guard-edit.mjs reports an invalid config.
  }
}

const command = configured()?.trim().split(/\s+/) ?? null;
const prettier = path.join(root, 'node_modules', '.bin', 'prettier');
if (!command && !existsSync(prettier)) {
  process.stderr.write('Prettier is not installed; formatting was skipped.\n');
  process.exit(0);
}

const [program, ...args] = command ?? [prettier, '--write', '--ignore-unknown'];
const result = spawnSync(program, [...args, ...targets], { cwd: root, encoding: 'utf8' });

if (result.error || result.status !== 0) {
  process.stderr.write(`${result.stdout ?? ''}${result.stderr ?? ''}${result.error?.message ?? ''}\n`);
  process.exit(2);
}
