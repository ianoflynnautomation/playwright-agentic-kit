// Reads a shell command well enough to check its arguments. Used by pre-tool-guard.mjs.
// It is not a shell: what it cannot read safely it reports, so the caller can refuse.

/**
 * Splits a command into pipeline stages of unquoted words.
 * `unsafe` names the first construct that could run or write something the words do not
 * show (chaining, a redirect, a substitution, an unclosed quote), or is null.
 */
export function parseCommand(command) {
  const stages = [[]];
  let word = null;
  let unsafe = null;
  const flag = reason => (unsafe ??= reason);
  const add = text => (word = (word ?? '') + text);
  const endWord = () => {
    if (word !== null) stages.at(-1).push(word);
    word = null;
  };

  for (let i = 0; i < command.length; i += 1) {
    const char = command[i];
    const next = command[i + 1];
    if (char === '\\') {
      if (next === '\n') i += 1;
      else if (next === undefined) flag('a trailing backslash');
      else {
        add(next);
        i += 1;
      }
    } else if (char === "'") {
      const end = command.indexOf("'", i + 1);
      if (end === -1) {
        flag('an unclosed quote');
        break;
      }
      add(command.slice(i + 1, end));
      i = end;
    } else if (char === '"') {
      add('');
      for (i += 1; i < command.length && command[i] !== '"'; i += 1) {
        if (command[i] === '`' || (command[i] === '$' && command[i + 1] === '(')) flag('a command substitution');
        if (command[i] === '\\' && /["\\$`\n]/.test(command[i + 1] ?? '')) i += 1;
        add(command[i] ?? '');
      }
      if (i >= command.length) flag('an unclosed quote');
    } else if (char === '`' || (char === '$' && next === '(')) {
      flag('a command substitution');
      add(char);
    } else if (char === '$' && (next === "'" || next === '"')) {
      flag('a $-quoted string');
    } else if (/[;&<>\n]/.test(char)) {
      flag('chaining or a redirect');
      endWord();
    } else if (char === '|') {
      if (next === '|' || next === '&') flag('chaining or a redirect');
      endWord();
      stages.push([]);
    } else if (/\s/.test(char)) {
      endWord();
    } else if (char === '{' && /^\{[^\s}]*(?:,|\.\.)/.test(command.slice(i))) {
      // `{-u,x}` becomes two words the checks below would not see.
      flag('a brace expansion');
      add(char);
    } else {
      add(char);
    }
  }
  endWord();
  return { stages, unsafe };
}

/** Separates leading NAME=value words from the command they apply to. */
export function splitAssignments(words) {
  const at = words.findIndex(word => !/^[A-Za-z_]\w*=/.test(word));
  const count = at === -1 ? words.length : at;
  return { assignments: words.slice(0, count), argv: words.slice(count) };
}

const LOADS_CODE =
  /^(?:NODE_OPTIONS|BASH_ENV|PATH|PAGER|LESSOPEN|RIPGREP_CONFIG_PATH|GIT_\w+|LD_\w+|DYLD_\w+|npm_config_\w+)=/i;

const startsWith = (argv, ...prefix) => prefix.every((word, i) => argv[i] === word);

/** The value of every `--name value`, `--name=value`, `-n value` and `-nvalue`. */
function optionValues(argv, long, short) {
  return argv.flatMap((word, i) => {
    if (word === long || word === short) return [argv[i + 1] ?? ''];
    if (word.startsWith(`${long}=`)) return [word.slice(long.length + 1)];
    if (!word.startsWith('--') && word.startsWith(short)) return [word.slice(short.length).replace(/^=/, '')];
    return [];
  });
}

const CURL_LONG = new Set(
  (
    '--silent --show-error --fail --location --head --include --insecure --compressed --get --verbose --ipv4 --ipv6 ' +
    '--max-time --connect-timeout --retry --retry-delay --retry-connrefused --header --write-out --url --cacert --output'
  ).split(' '),
);

function curlProblem(argv) {
  for (let i = 1; i < argv.length; i += 1) {
    const word = argv[i];
    if (word.startsWith('--')) {
      const [name, inline] = word.split(/=(.*)/s);
      if (!CURL_LONG.has(name)) return `curl ${name} is not a read-only option`;
      if (name === '--output' && (inline ?? argv[i + 1]) !== '/dev/null') return 'curl may not write a file';
    } else if (/^-./.test(word)) {
      for (let j = 1; j < word.length; j += 1) {
        const letter = word[j];
        if ('sSfLIikGv46'.includes(letter)) continue;
        const value = word.slice(j + 1) || argv[i + 1];
        if (letter === 'o' && value !== '/dev/null') return 'curl may not write a file';
        if (!'omHw'.includes(letter)) return `curl -${letter} is not a read-only option`;
        if (j === word.length - 1) i += 1;
        break;
      }
    }
  }
  return null;
}

function playwrightProblem(argv) {
  for (const [i, word] of argv.entries()) {
    if (/^-u/.test(word) || /^--update-/.test(word)) return 'agents may not update snapshots';
    if (/^--timeout(=|$)/.test(word)) return 'agents may not change the test timeout';
    if (/^--ignore-snapshots$/.test(word)) return 'agents may not ignore snapshots';
    if (/^--retries(=|$)/.test(word) && (word.split('=')[1] ?? argv[i + 1]) !== '0') {
      return 'agents may not add retries';
    }
  }
  return null;
}

function issueProblem(argv, repository) {
  if (!['create', 'comment'].includes(argv[2])) return null;
  if (!repository) return 'project.issueRepository is not set, so there is nowhere to file';
  const repos = optionValues(argv, '--repo', '-R');
  if (repos.length === 0 || repos.some(repo => repo !== repository)) {
    return `issues go to --repo ${repository} only`;
  }
  // A URL argument overrides --repo. A body file could be any file on this machine.
  if (argv.some(word => /^https?:\/\/\S+$/.test(word))) return 'name the issue by number, not by URL';
  if (argv.some(word => /^(?:--body-file(?:=|$)|-F)/.test(word))) return 'pass the issue text with --body';
  return null;
}

/** Why one pipeline stage of a scoped agent is refused, or null. */
export function stageProblem(words, { issueRepository = null } = {}) {
  const { assignments, argv } = splitAssignments(words);
  const loads = assignments.find(word => LOADS_CODE.test(word));
  if (loads) return `${loads.split('=')[0]} can change which program runs`;
  for (const word of argv) {
    if (/^--(?:fix|write)\b/.test(word)) return `${word} changes files`;
    if (/^--out/.test(word) && argv[0] !== 'curl') return `${word} writes a file`;
    if (/^--(?:pre|hostname-bin)(?:=|$)/.test(word)) return `${word} runs a program`;
  }
  if (argv[0] === 'sort' && argv.some(word => /^-[A-Za-z]*o/.test(word) || /^--(?:o|compress)/.test(word))) {
    return 'sort may not write a file or run a program';
  }
  if (argv[0] === 'uniq' && argv.slice(1).filter(word => !word.startsWith('-')).length > 1) {
    return 'uniq may not write a file';
  }
  if (argv[0] === 'curl') return curlProblem(argv);
  if (startsWith(argv, 'npx', 'playwright', 'test')) return playwrightProblem(argv);
  if (startsWith(argv, 'gh', 'issue')) return issueProblem(argv, issueRepository);
  return null;
}

/** True when a run names production through an environment variable or --project, quoted or not. */
export function targetsProduction(stages) {
  const production = /\b(?:prod|production)\b/i;
  return stages.some(words => {
    const { assignments, argv } = splitAssignments(words);
    if (assignments.some(word => /^\w*(?:ENV|URL)=/i.test(word) && production.test(word))) return true;
    return argv.includes('playwright') && optionValues(argv, '--project', '\0').some(name => production.test(name));
  });
}
