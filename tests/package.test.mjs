// What a repository gets when it installs the kit as an npm dependency.
// Run: npm test
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const json = file => JSON.parse(readFileSync(path.join(KIT, file), 'utf8'));
const run = spawnSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], { cwd: KIT, encoding: 'utf8' });
const packed = new Set(JSON.parse(run.stdout)[0].files.map(file => file.path));

test('every command is packed and starts with a node shebang', () => {
  for (const [name, file] of Object.entries(json('package.json').bin)) {
    assert.ok(packed.has(file), `${name}: ${file} is not packed`);
    assert.match(readFileSync(path.join(KIT, file), 'utf8'), /^#!\/usr\/bin\/env node\n/, file);
  }
});

test('the package is a complete marketplace', () => {
  assert.ok(packed.has('.claude-plugin/marketplace.json'));
  for (const { name, source } of json('.claude-plugin/marketplace.json').plugins) {
    const folder = path.posix.normalize(source);
    assert.ok(packed.has(`${folder}/.claude-plugin/plugin.json`), name);
    const skills = path.join(KIT, folder, 'skills');
    for (const skill of existsSync(skills) ? readdirSync(skills) : []) {
      assert.ok(packed.has(`${folder}/skills/${skill}/SKILL.md`), skill);
    }
  }
  assert.ok(packed.has('plugins/pw-agentic-core/hooks/hooks.json'));
  assert.ok(packed.has('plugins/pw-agentic-core/schema/agentic.config.schema.json'));
});

test('evals and tests stay out of the package', () => {
  assert.deepEqual(
    [...packed].filter(file => /(^|\/)(evals|tests)\//.test(file)),
    [],
  );
});

test('every package path an adapter names exists', () => {
  const adapters = path.join(KIT, 'adapters');
  for (const file of readdirSync(adapters, { recursive: true }).filter(name =>
    /playwright-.*\.(md|toml)$/.test(name),
  )) {
    const text = readFileSync(path.join(adapters, file), 'utf8');
    const named = [...text.matchAll(/node_modules\/playwright-agentic-kit\/([\w./-]+\.md)/g)].map(match => match[1]);
    assert.ok(named.length > 0, `${file} names no procedure or policy`);
    for (const target of named) assert.ok(packed.has(target), `${file}: ${target}`);
  }
});
