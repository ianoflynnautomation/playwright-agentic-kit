// The static lint reports each defect it exists to catch.
// Run: npm test
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { checkFile } from '../scripts/check-agents.mjs';

const known = {
  skills: new Set(['agentic-testing', 'test-design']),
  optionalSkills: new Set(['visual-testing']),
  placeholders: new Set(['featureSpecs']),
};
const file = (matter, body) => `---\n${matter}\n---\n\n${body}\n`;
const AGENT = [
  'name: a-tester',
  'description: >-',
  '  Checks a thing. Use when a thing',
  '  needs a check.',
  'skills:',
  '  - agentic-testing',
  'model: sonnet',
  'maxTurns: 10',
].join('\n');
const COMMAND = 'description: Does a thing.\ndisable-model-invocation: true';
const agent = (matter, body = 'Check it.') => checkFile('agent', 'a-tester', file(matter, body), known);
const command = (matter, body) => checkFile('command', 'go', file(matter, body), known);

describe('check-agents', () => {
  test('a sound agent has no problem', () =>
    assert.deepEqual(agent(AGENT, 'Follow the `test-design` skill in `{featureSpecs}`.'), []));

  const agentCases = [
    ['a file cut off mid-word', AGENT, 'They do not override the invoking workfl', /ends mid-sentence/],
    ['an undefined placeholder', AGENT, 'Write to `{featureSpec}`.', /\{featureSpec\} is not in/],
    ['an unknown skill', AGENT, 'Follow the `test-desing` skill.', /unknown skill 'test-desing'/],
    ['no trigger in the description', AGENT.replace('Use when', 'For when'), 'Check it.', /when to use it/],
    ['no preloaded policy', AGENT.replace('agentic-testing', 'test-design'), 'Check it.', /does not preload/],
    ['no turn limit', AGENT.replace('maxTurns: 10', 'color: red'), 'Check it.', /no maxTurns/],
    ['a name that is not the file name', AGENT.replace('a-tester', 'b-tester'), 'Check it.', /expected 'a-tester'/],
  ];
  for (const [name, matter, body, expected] of agentCases) {
    test(name, () => assert.match(agent(matter, body).join('\n'), expected));
  }

  test('a forked command that waits for a reply', () => {
    const gate = 'Ask which titles to implement, then end your turn.';
    assert.match(command(`${COMMAND}\ncontext: fork`, gate).join('\n'), /cannot use context: fork/);
    assert.deepEqual(command(COMMAND, gate), []);
    assert.deepEqual(command(`${COMMAND}\ncontext: fork`, 'Report, then stop.'), []);
  });

  test('a skill over 500 lines', () => {
    const long = file('name: big\ndescription: Big. Use when big.', 'Line.\n'.repeat(500));
    assert.match(checkFile('skill', 'big', long, known).join('\n'), /over 500 lines/);
  });
});
