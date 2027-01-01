// Loads agentic.config.json: the per-repo values the agentic testing kit reads instead of
// hard-coding them. Used by the hooks in .claude/hooks/ and by scripts/ (spec-check,
// mutation-audit). Missing keys fall back to DEFAULTS, which follow Playwright's own
// conventions, so a repo only lists what differs. Arrays replace, objects merge.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

export const CONFIG_FILE = 'agentic.config.json';

export const DEFAULTS = Object.freeze({
  paths: {
    featureSpecs: 'specs/features',
    // One feature's spec inside featureSpecs: '{feature}.md', or '{feature}/spec.md' for a folder each.
    specFile: '{feature}.md',
    featureTasks: 'specs/tasks',
    // Who approved which scenario, as content hashes. Put this folder under CODEOWNERS.
    approvals: 'specs/approvals',
    specTemplates: 'specs/templates',
    explorationReports: 'specs/exploration',
    mutationReports: 'specs/mutation',
    tests: 'tests',
    featureTests: 'tests/features',
    seedSpec: 'tests/seed.spec.ts',
    exploreSpec: 'tests/agents/explore.spec.ts',
    authState: 'playwright/.auth',
    // Not under .claude/: Claude Code never auto-approves a write there.
    workflowLedger: '.agentic/state.md',
    // Red and green runs recorded by `agentic prove`, one file per scenario.
    evidence: '.agentic/evidence',
    uiSources: 'src/ui',
    apiSources: 'src/api',
    // Test folders outside featureTests that hold cross-cutting slices (layout, accessibility).
    // Writers may write there too. Empty by default.
    sharedTests: [],
  },
  playwright: {
    uiConfig: 'playwright.config.ts',
    apiConfig: 'playwright.config.ts',
    seedProject: 'chromium',
    testProject: 'chromium',
  },
  commands: {
    specCheck: 'npm run spec:check',
    typecheck: 'npm run typecheck',
    lint: 'npm run lint',
    mutationAudit: 'npm run mutation:audit',
    // The `agentic` tool, up to its subcommand.
    agentic: 'npm run agentic --',
    // Formats the files an agent writes, given as arguments. Null: Prettier, when it is installed.
    format: null,
  },
  specCheck: {
    // File names that hold tests, as a RegExp source.
    testFile: '\\.spec\\.[cm]?tsx?$',
    unclaimedTests: [],
    // Null writes no file. A repository sets a repo-relative path to opt in.
    coverage: null,
    // One requirement id as a RegExp source. Null means `#142` or `group/project#142`, with ranges.
    requirementId: null,
    // Actors whose action in an expected result is a misplaced step. Empty turns the check off.
    actors: ['visitor', 'client'],
    // 'strict': a block's steps and expected results equal its test's test.step titles. 'off': titles only.
    stepAgreement: 'strict',
  },
  gate: {
    // A RegExp source: a call whose name matches is an assertion, like `basketPage.expectTotal()`.
    assertionHelper: '(?:expect|assert|verify)[A-Z]\\w*',
  },
  // Practice skills the agents consult; the kit names no style. Null: the agents' neutral defaults.
  practices: {
    scenarioStyle: null,
    specSource: null,
  },
  mutationAudit: {
    project: 'chromium',
    allowedEnvs: ['local'],
    specPattern: '{featureTests}/{feature}/{feature}.spec.ts',
  },
  protectedPaths: [],
  integrations: [],
  project: {
    conventionsSkill: null,
    environmentsSkill: null,
    appRepository: null,
    issueRepository: null,
    // Label for a filed app defect. Null files without one.
    issueLabel: null,
    // Hosts no agent may test or open: 'shop.example.com', or '*.example.com' for its subdomains.
    productionHosts: [],
    appSpecs: null,
    acceptanceTier: 'acceptance',
    preflight: [],
    repeatEach: 5,
  },
});

/** A host name, optionally with a leading `*.`. No scheme, port or path. */
const HOST = /^(\*\.)?[a-z0-9-]+(\.[a-z0-9-]+)*$/i;

const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);

function merge(base, override) {
  if (!isObject(base) || !isObject(override)) return override === undefined ? base : override;
  const out = { ...base };
  for (const [key, value] of Object.entries(override)) {
    if (key === '$schema') continue;
    out[key] = merge(base[key], value);
  }
  return out;
}

function assertRelative(label, value) {
  if (typeof value !== 'string' || value === '') throw new Error(`${label} must be a non-empty string`);
  const normalized = value.split('\\').join('/');
  if (path.isAbsolute(value) || normalized.split('/').includes('..')) {
    throw new Error(`${label} must be a path inside the repository: '${value}'`);
  }
}

function validate(config) {
  for (const [key, value] of Object.entries(config.paths)) {
    if (key !== 'sharedTests') assertRelative(`paths.${key}`, value);
  }
  // With a fixed name, every feature would share one spec and one set of approvals.
  if (!/^[^{}]*\{feature\}[^{}]*\.md$/.test(config.paths.specFile)) {
    throw new Error("paths.specFile must name {feature} once and end in .md, such as '{feature}/spec.md'");
  }
  if (!Array.isArray(config.paths.sharedTests)) throw new Error('paths.sharedTests must be an array');
  config.paths.sharedTests.forEach((p, i) => assertRelative(`paths.sharedTests[${i}]`, p));
  for (const [key, value] of Object.entries(config.playwright)) assertRelative(`playwright.${key}`, value);
  for (const [key, value] of Object.entries(config.commands)) {
    if (key === 'format' && value === null) continue;
    if (typeof value !== 'string' || value.trim() === '') throw new Error(`commands.${key} must be a command`);
  }
  if (!Array.isArray(config.specCheck.unclaimedTests)) throw new Error('specCheck.unclaimedTests must be an array');
  config.specCheck.unclaimedTests.forEach((p, i) => assertRelative(`specCheck.unclaimedTests[${i}]`, p));
  if (config.specCheck.coverage !== null) assertRelative('specCheck.coverage', config.specCheck.coverage);
  const { requirementId, actors, stepAgreement, testFile } = config.specCheck;
  try {
    if (typeof testFile !== 'string' || !testFile) throw new Error('empty');
    new RegExp(testFile);
  } catch (error) {
    throw new Error(`specCheck.testFile is not a valid RegExp source: ${error.message}`);
  }
  if (requirementId !== null) {
    if (typeof requirementId !== 'string' || requirementId === '') {
      throw new Error('specCheck.requirementId must be a RegExp source or null');
    }
    try {
      new RegExp(requirementId);
    } catch (error) {
      throw new Error(`specCheck.requirementId is not a valid RegExp: ${error.message}`);
    }
  }
  if (!Array.isArray(actors) || actors.some(actor => typeof actor !== 'string' || !actor)) {
    throw new Error('specCheck.actors must be an array of names');
  }
  if (!['strict', 'off'].includes(stepAgreement)) throw new Error("specCheck.stepAgreement must be 'strict' or 'off'");
  try {
    if (typeof config.gate.assertionHelper !== 'string' || !config.gate.assertionHelper) throw new Error('empty');
    new RegExp(config.gate.assertionHelper);
  } catch (error) {
    throw new Error(`gate.assertionHelper is not a valid RegExp source: ${error.message}`);
  }
  if (!Array.isArray(config.protectedPaths)) throw new Error('protectedPaths must be an array');
  config.protectedPaths.forEach((entry, i) => {
    if (!isObject(entry) || typeof entry.glob !== 'string' || typeof entry.reason !== 'string') {
      throw new Error(`protectedPaths[${i}] must be { "glob": "...", "reason": "..." }`);
    }
  });
  for (const [key, value] of Object.entries(config.practices)) {
    if (value !== null && (typeof value !== 'string' || value === '')) {
      throw new Error(`practices.${key} must be a skill name or null`);
    }
  }
  if (!Array.isArray(config.mutationAudit.allowedEnvs)) throw new Error('mutationAudit.allowedEnvs must be an array');
  const { productionHosts } = config.project;
  if (!Array.isArray(productionHosts) || productionHosts.some(host => !HOST.test(host))) {
    throw new Error("project.productionHosts must be an array of host names such as 'shop.example.com'");
  }
  if (!Array.isArray(config.integrations) || config.integrations.some(name => typeof name !== 'string' || !name)) {
    throw new Error('integrations must be an array of skill names');
  }
  return config;
}

/** The kit defaults as a full config, for callers that must keep going without a file. */
export const defaultConfig = () => validate(merge(DEFAULTS, {}));

/**
 * Returns { config, source }. source is the config file path, or 'defaults' when the repo
 * has none. Throws when the file exists but is not valid JSON or breaks a rule above.
 */
export function loadConfig(root = process.cwd()) {
  const file = path.join(root, CONFIG_FILE);
  if (!existsSync(file)) return { config: defaultConfig(), source: 'defaults' };
  let parsed;
  try {
    parsed = JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    throw new Error(`${CONFIG_FILE} is not valid JSON: ${error.message}`);
  }
  if (!isObject(parsed)) throw new Error(`${CONFIG_FILE} must hold a JSON object`);
  try {
    return { config: validate(merge(DEFAULTS, parsed)), source: file };
  } catch (error) {
    throw new Error(`${CONFIG_FILE}: ${error.message}`);
  }
}

/** Finds a production host in free text such as a shell command or a URL. Null when none is set. */
export function productionHostPattern(hosts) {
  if (hosts.length === 0) return null;
  const source = host => (host.startsWith('*.') ? `(?:[\\w-]+\\.)+${escapeRegExp(host.slice(2))}` : escapeRegExp(host));
  return new RegExp(`(?<![\\w.-])(?:${hosts.map(source).join('|')})(?![\\w-]|\\.\\w)`, 'i');
}

/** A directory path with exactly one trailing slash, for prefix checks. */
export const asDir = p => `${p.replace(/\/+$/, '')}/`;

/** The repo-relative spec file of one feature. */
export const specPath = (paths, feature) =>
  `${asDir(paths.featureSpecs)}${paths.specFile.replace('{feature}', () => feature)}`;

/** The feature a repo-relative file is the spec of, or null when it is not a feature spec. */
export function specFeature(paths, file) {
  const [before, after] = `${asDir(paths.featureSpecs)}${paths.specFile}`.split('{feature}');
  return new RegExp(`^${escapeRegExp(before)}([\\w.-]+)${escapeRegExp(after)}$`).exec(file)?.[1] ?? null;
}

/** Escapes a literal string for use inside a RegExp. */
export const escapeRegExp = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** A repo-relative glob (`**`, `*`, `?`) as an anchored RegExp over '/'-separated paths. */
export function globToRegExp(glob) {
  let source = '';
  for (let i = 0; i < glob.length; i += 1) {
    const char = glob[i];
    if (char === '*' && glob[i + 1] === '*') {
      const slash = glob[i + 2] === '/';
      source += slash ? '(?:.*/)?' : '.*';
      i += slash ? 2 : 1;
    } else if (char === '*') {
      source += '[^/]*';
    } else if (char === '?') {
      source += '[^/]';
    } else {
      source += escapeRegExp(char);
    }
  }
  return new RegExp(`^${source}$`);
}

/** Fills {key} placeholders from the given values; unknown keys are left as they are. */
export const fillPattern = (pattern, values) =>
  pattern.replace(/\{(\w+)\}/g, (whole, key) => (key in values ? values[key] : whole));
