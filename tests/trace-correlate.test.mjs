// The trace correlation script, with a local stand-in for Tempo and for `docker logs`.
// Run: npm test
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { sampleRepo } from './support/hook-runner.mjs';

const SCRIPT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../plugins/pw-agentic-tracing/skills/trace-correlation/scripts/trace-correlate.mjs',
);
const FAILED = 'a'.repeat(32);
const EXPIRED = 'b'.repeat(32);

const attempt = (status, startTime, traceId, extra = {}) => ({
  retry: 0,
  status,
  startTime,
  duration: 1000,
  annotations: traceId ? [{ type: 'trace-id', description: traceId }] : [],
  ...extra,
});
const spec = (title, results) => ({
  title,
  file: 'orders.spec.ts',
  line: 7,
  tests: [{ projectName: 'chromium', results }],
});
const REPORT = {
  suites: [
    {
      title: 'orders.spec.ts',
      specs: [
        spec('shopper should see an order', [
          attempt('failed', '2026-01-01T10:00:00.000Z', FAILED, { error: { message: 'Expected: 1\nReceived: 0' } }),
          attempt('passed', '2026-01-01T10:05:00.000Z', EXPIRED, { retry: 1 }),
        ]),
      ],
      // A describe block nests its tests one level down.
      suites: [
        { title: 'Basket', specs: [spec('shopper should see a total', [attempt('passed', '2026-01-01T10:00:00.500Z')])] },
      ],
    },
  ],
};

const span = (name, ms, attributes = {}, extra = {}) => ({
  name,
  startTimeUnixNano: '1767261600000000000',
  endTimeUnixNano: String(1767261600000000000n + BigInt(ms) * 1000000n),
  attributes: Object.entries(attributes).map(([key, value]) => ({ key, value })),
  ...extra,
});
const TRACE = {
  batches: [
    {
      resource: { attributes: [{ key: 'service.name', value: { stringValue: 'orders-api' } }] },
      scopeSpans: [
        {
          spans: [
            span('GET /orders', 40, { 'http.response.status_code': { intValue: '500' } }),
            span('find orders', 900, { 'db.statement': { stringValue: 'SELECT * FROM orders' } }),
            span('render', 5, {}, { status: { code: 'STATUS_CODE_ERROR' } }),
          ],
        },
      ],
    },
  ],
};

const LOGS = [
  'GET /orders responded 200 in 12.5 ms',
  'GET /orders responded 200 in 812.0 ms',
  'GET /orders responded 503 in 3.0 ms',
  'ERROR could not reach the stock service',
].join('\n');

let tempo;
let tempoUrl;
before(async () => {
  tempo = createServer((req, res) => {
    const found = req.url === `/api/traces/${FAILED}`;
    res.writeHead(found ? 200 : 404, { 'content-type': 'application/json' });
    res.end(found ? JSON.stringify(TRACE) : '{}');
  });
  await new Promise(resolve => tempo.listen(0, '127.0.0.1', resolve));
  tempoUrl = `http://127.0.0.1:${tempo.address().port}`;
});
after(() => tempo.close());

/** Runs the script. `docker` is the exit code of the stand-in. */
function correlate(args, { docker = 0, report = REPORT } = {}) {
  const repo = sampleRepo();
  mkdirSync(path.join(repo, 'bin'));
  mkdirSync(path.join(repo, 'test-results'));
  writeFileSync(path.join(repo, 'test-results', 'results.json'), JSON.stringify(report));
  writeFileSync(
    path.join(repo, 'bin', 'docker'),
    docker === 0
      ? `#!/usr/bin/env node\nconsole.log(${JSON.stringify(LOGS)});\n`
      : `#!/usr/bin/env node\nconsole.error('No such container: api');\nprocess.exit(${docker});\n`,
  );
  chmodSync(path.join(repo, 'bin', 'docker'), 0o755);
  const env = { ...process.env, PATH: `${path.join(repo, 'bin')}:${process.env.PATH}` };
  delete env.TEMPO_URL;
  // spawn, not spawnSync: the Tempo stand-in runs in this process.
  return new Promise(resolve => {
    const child = spawn(process.execPath, [SCRIPT, ...args], { cwd: repo, env });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', chunk => (stdout += chunk));
    child.stderr.on('data', chunk => (stderr += chunk));
    child.on('close', status => resolve({ status, stdout, stderr }));
  });
}
const json = async (...args) => {
  const run = await correlate(...args);
  assert.equal(run.status, 0, run.stderr);
  return JSON.parse(run.stdout);
};

describe('trace-correlate', () => {
  test('by default it reports failed attempts only, with the first line of the error', async () => {
    const results = await json(['--json']);
    assert.equal(results.length, 1);
    assert.equal(results[0].title, 'shopper should see an order');
    assert.equal(results[0].retry, 0);
    assert.equal(results[0].traceId, FAILED);
    assert.equal(results[0].error, 'Expected: 1');
    assert.equal(results[0].file, 'orders.spec.ts:7');
  });

  test('--all includes passing attempts and nested suites; --test filters by title', async () => {
    assert.equal((await json(['--json', '--all'])).length, 3);
    const [only, ...rest] = await json(['--json', '--all', '--test', 'A TOTAL']);
    assert.equal(only.title, 'shopper should see a total');
    assert.deepEqual(rest, []);
  });

  test('a run with no failed attempt says so', async () => {
    const run = await correlate(['--test', 'a total']);
    assert.equal(run.status, 0);
    assert.match(run.stdout, /no failed attempts matching \/a total\/.*\(3 attempts/);
  });

  test('Tempo: failed spans, the slowest span first, and the service', async () => {
    const [{ tempo: found }] = await json(['--json', '--tempo', `${tempoUrl}/`]);
    assert.equal(found.spans, 3);
    assert.deepEqual(found.services, ['orders-api']);
    assert.deepEqual(
      found.errors.map(s => s.name),
      ['GET /orders', 'render'],
    );
    assert.equal(found.slowest[0].name, 'find orders');
    assert.equal(found.slowest[0].ms, 900);
    assert.equal(found.slowest[0].db, 'SELECT * FROM orders');
  });

  test('Tempo: a missing trace, a missing id and an unreachable server are each explained', async () => {
    const results = await json(['--json', '--all', '--tempo', tempoUrl]);
    const why = title => results.filter(r => r.title === title).at(-1).tempo.skipped;
    assert.match(why('shopper should see an order'), /trace not in Tempo/);
    assert.match(why('shopper should see a total'), /no trace id/);
    const [down] = await json(['--json', '--tempo', 'http://127.0.0.1:1']);
    assert.match(down.tempo.skipped, /Tempo unreachable/);
  });

  test('Docker: errors, 5xx answers and slow answers are notable; overlapping attempts are counted', async () => {
    const [{ docker }] = await json(['--json']);
    assert.equal(docker.lines, 4);
    assert.equal(docker.notable.length, 3);
    assert.ok(!docker.notable.some(line => line.includes('12.5 ms')));
    assert.equal(docker.overlapping, 1);
    assert.equal(docker.window, '2026-01-01T09:59:59.750Z → 2026-01-01T10:00:01.250Z');
  });

  test('Docker: --slow-ms moves the threshold', async () => {
    const [{ docker }] = await json(['--json', '--slow-ms', '1000']);
    assert.equal(docker.notable.length, 2);
  });

  test('Docker: a missing container is a reason, not a crash', async () => {
    const [{ docker }] = await json(['--json'], { docker: 1 });
    assert.match(docker.skipped, /no logs from container 'api' \(No such container/);
  });

  test('the text report names the test, the trace and both backends', async () => {
    const run = await correlate(['--tempo', tempoUrl]);
    assert.equal(run.status, 0, run.stderr);
    assert.match(run.stdout, /## shopper should see an order {2}\[chromium · retry 0 · failed\]/);
    assert.match(run.stdout, /tempo: 3 spans across orders-api/);
    assert.match(run.stdout, /docker 'api': 4 lines in window, shared with 1 other attempts/);
  });
});
