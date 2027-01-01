// Reads a Playwright JSON report: which tests failed, how, and what a rule can say about why.

export const plain = text => text.replace(/\u001b\[[0-9;]*m/g, '');

/** Every test in the report, one row for each project and repeat. */
export function readReport(json) {
  const rows = [];
  const visit = (suite, parent) => {
    const file = suite.file ?? parent;
    for (const spec of suite.specs ?? []) {
      for (const item of spec.tests ?? []) {
        rows.push({
          title: spec.title,
          file: spec.file ?? file,
          line: spec.line ?? null,
          project: item.projectName ?? null,
          status: item.status,
          attempts: item.results ?? [],
        });
      }
    }
    for (const child of suite.suites ?? []) visit(child, file);
  };
  for (const suite of json.suites ?? []) visit(suite, null);
  return rows;
}

const FAILED = new Set(['failed', 'timedOut', 'interrupted']);
const messageOf = attempt => plain(attempt.error?.message ?? attempt.errors?.[0]?.message ?? '');

/**
 * What a failure looks like without the parts that change from run to run: its first line, and
 * the locator it waited for.
 */
export function signature(message) {
  const lines = message.split('\n').map(line => line.trim());
  const locator = lines.find(line => /^(Locator:|waiting for |- waiting for )/.test(line));
  return [lines.find(Boolean) ?? 'no error message', locator]
    .filter(Boolean)
    .join(' | ')
    .replace(/\b\d+(?:\.\d+)?m?s\b/g, '<time>')
    .replace(/:\d{4,5}\b/g, ':<port>')
    .replace(/\b[0-9a-f]{8}-[0-9a-f-]{27}\b/gi, '<id>');
}

// Only what Playwright or the network stack says. A 5xx may be the product's own defect.
const ENVIRONMENT = [
  [
    /\bERR_(?:CONNECTION_\w+|NAME_NOT_RESOLVED|INTERNET_DISCONNECTED|ADDRESS_UNREACHABLE|NETWORK_CHANGED)\b/,
    'no connection',
  ],
  [/\bE(?:CONNREFUSED|CONNRESET|NOTFOUND|AI_AGAIN|HOSTUNREACH)\b/, 'no connection'],
  [/\b(?:status(?: code)?|received|HTTP)\b[^\n]{0,20}\b429\b|\bToo Many Requests\b/i, 'rate limited'],
  [/Executable doesn't exist|browserType\.launch:/, 'the browser did not start'],
];

/**
 * The failures, grouped by signature, largest first. A rule gives a group a `hint` only when the
 * report alone shows it: 'environment', or 'intermittent' when every test in it also passed.
 * Everything else is null: somebody has to read the spec and the page.
 */
export function classifyReport(json) {
  const tests = new Map();
  for (const row of readReport(json)) {
    const key = [row.file, row.title, row.project].join('\0');
    const test = tests.get(key) ?? { ...row, attempts: [] };
    test.attempts.push(...row.attempts);
    tests.set(key, test);
  }
  const groups = new Map();
  for (const { title, file, line, project, status, attempts } of tests.values()) {
    // A test marked test.fail() is expected to fail.
    const failed = attempts.filter(attempt => FAILED.has(attempt.status));
    if (failed.length === 0 || (status === 'expected' && !attempts.some(attempt => attempt.status === 'passed')))
      continue;
    const message = messageOf(failed.at(-1));
    const key = signature(message);
    const group = groups.get(key) ?? { signature: key, hint: null, why: null, tests: [], message };
    group.tests.push({
      title,
      file,
      line,
      project,
      attempts: attempts.length,
      failed: failed.length,
      passed: attempts.filter(attempt => attempt.status === 'passed').length,
    });
    groups.set(key, group);
  }
  for (const group of groups.values()) {
    const environment = ENVIRONMENT.find(([pattern]) => pattern.test(group.message));
    if (environment) [group.hint, group.why] = ['environment', environment[1]];
    else if (group.tests.every(test => test.passed > 0)) {
      [group.hint, group.why] = ['intermittent', 'the same test failed and passed in this run'];
    }
    delete group.message;
  }
  return [...groups.values()].sort((a, b) => b.tests.length - a.tests.length);
}
