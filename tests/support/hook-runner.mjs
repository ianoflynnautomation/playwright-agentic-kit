// Runs a hook script against a throwaway repository, the way Claude Code calls it.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after } from 'node:test';
import { fileURLToPath } from 'node:url';

export const SCRIPTS = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../plugins/pw-agentic-core/hooks/scripts',
);
const made = [];
after(() => made.forEach(dir => rmSync(dir, { recursive: true, force: true })));

export function sampleRepo(config) {
  const dir = realpathSync(mkdtempSync(path.join(tmpdir(), 'agentic-kit-')));
  made.push(dir);
  mkdirSync(path.join(dir, 'specs', 'features'), { recursive: true });
  if (config !== undefined) {
    writeFileSync(path.join(dir, 'agentic.config.json'), typeof config === 'string' ? config : JSON.stringify(config));
  }
  return dir;
}

export function runHook(repo, script, input) {
  return spawnSync('node', [path.join(SCRIPTS, script)], {
    input: JSON.stringify({ cwd: repo, ...input }),
    env: { ...process.env, CLAUDE_PROJECT_DIR: repo },
    encoding: 'utf8',
  });
}

/** Runs one hook and returns 'allow', 'deny' or 'block' (exit code 2), with the reason. */
export function decide(repo, script, input) {
  const result = runHook(repo, script, input);
  if (result.status === 2) return { decision: 'block', reason: result.stderr.trim() };
  assert.equal(result.status, 0, `${script} failed: ${result.stderr}`);
  if (/"decision":\s*"block"/.test(result.stdout)) {
    return { decision: 'block', reason: JSON.parse(result.stdout).reason ?? '' };
  }
  if (result.stdout.includes('"deny"')) {
    return { decision: 'deny', reason: JSON.parse(result.stdout).hookSpecificOutput?.permissionDecisionReason ?? '' };
  }
  return { decision: 'allow', reason: '' };
}

export const bash = (command, agent) => ({
  tool_name: 'Bash',
  tool_input: { command },
  ...(agent ? { agent_type: agent } : {}),
});
export const write = (file, agent) => ({
  tool_name: 'Write',
  tool_input: { file_path: file },
  ...(agent ? { agent_type: agent } : {}),
});
export const read = file => ({ tool_name: 'Read', tool_input: { file_path: file } });
