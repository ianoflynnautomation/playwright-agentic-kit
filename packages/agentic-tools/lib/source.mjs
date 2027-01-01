// Reads Playwright test code without a TypeScript parser: the kit has no dependencies, and
// the TypeScript version differs per suite. It finds tests, steps, functions and assertions
// by matching brackets in text whose strings and comments are blanked out.
import { createHash } from 'node:crypto';

const BEFORE_REGEX = /(?:^|[(,=:[!&|?{;+\-*%~^<>]|\b(?:return|typeof|case|in|of|do|else|void|delete|await|yield))$/;

/**
 * Two same-length copies of the source, so an index means the same place in all three:
 * `code` has comments blanked; `mask` has comments, string text and regex text blanked.
 */
export function scan(source) {
  const code = source.split('');
  const mask = source.split('');
  const blank = (chars, from, to) => {
    for (let i = from; i < to; i += 1) if (chars[i] !== '\n') chars[i] = ' ';
  };
  // Brace depth inside each open `${`, so its closing brace returns to the template.
  const templates = [];
  let recent = '';
  let i = 0;

  const template = from => {
    let at = from;
    while (at < source.length && source[at] !== '`') {
      if (source[at] === '\\') at += 2;
      else if (source[at] === '$' && source[at + 1] === '{') {
        blank(mask, from, at);
        templates.push(0);
        recent = '{';
        return at + 2;
      } else at += 1;
    }
    blank(mask, from, Math.min(at, source.length));
    recent = '`';
    return at + 1;
  };

  while (i < source.length) {
    const char = source[i];
    const next = source[i + 1];
    if (char === '/' && (next === '/' || next === '*')) {
      const found = source.indexOf(next === '/' ? '\n' : '*/', i + 2);
      const end = found === -1 ? source.length : found + (next === '/' ? 0 : 2);
      blank(code, i, end);
      blank(mask, i, end);
      i = end;
    } else if (char === "'" || char === '"') {
      let end = i + 1;
      while (end < source.length && source[end] !== char && source[end] !== '\n') end += source[end] === '\\' ? 2 : 1;
      blank(mask, i + 1, Math.min(end, source.length));
      recent = char;
      i = end + 1;
    } else if (char === '`') {
      i = template(i + 1);
    } else if (char === '/' && BEFORE_REGEX.test(recent.trimEnd())) {
      let end = i + 1;
      let inClass = false;
      while (end < source.length && source[end] !== '\n' && (inClass || source[end] !== '/')) {
        if (source[end] === '[') inClass = true;
        else if (source[end] === ']') inClass = false;
        end += source[end] === '\\' ? 2 : 1;
      }
      blank(mask, i + 1, Math.min(end, source.length));
      recent = '/';
      i = end + 1;
    } else {
      if (templates.length > 0) {
        if (char === '{') templates[templates.length - 1] += 1;
        if (char === '}') {
          if (templates.at(-1) === 0) {
            templates.pop();
            i = template(i + 1);
            continue;
          }
          templates[templates.length - 1] -= 1;
        }
      }
      if (!/\s/.test(char)) recent = (recent + char).slice(-12);
      else if (!recent.endsWith(' ')) recent = `${recent} `.slice(-12);
      i += 1;
    }
  }
  return { source, code: code.join(''), mask: mask.join('') };
}

const CLOSES = { '(': ')', '{': '}', '[': ']' };

/** The index of the bracket that closes the one at `open`, or the end of the text. */
export function closing(mask, open) {
  const stack = [];
  for (let i = open; i < mask.length; i += 1) {
    const char = mask[i];
    if (CLOSES[char]) stack.push(CLOSES[char]);
    else if (char === stack.at(-1)) {
      stack.pop();
      if (stack.length === 0) return i;
    }
  }
  return mask.length;
}

export const lineAt = (source, index) => source.slice(0, index).split('\n').length;

/** Whitespace, trailing commas and comments do not count as a change. */
const tidy = text =>
  text
    .replace(/\s+/g, ' ')
    .replace(/,\s*([)\]}])/g, '$1')
    .replace(/([([{])\s+/g, '$1')
    .replace(/\s+([)\]},;.])/g, '$1')
    .trim();

/** The arguments between two brackets, as tidy source text. */
function splitArguments(file, open, close) {
  const parts = [];
  let from = open + 1;
  for (let i = open + 1; i < close; i += 1) {
    if (CLOSES[file.mask[i]]) i = closing(file.mask, i);
    else if (file.mask[i] === ',') {
      parts.push(tidy(file.code.slice(from, i)));
      from = i + 1;
    }
  }
  parts.push(tidy(file.code.slice(from, close)));
  return parts.filter(Boolean);
}

const literal = text => /^(['"`])([\s\S]*)\1$/.exec(text)?.[2].replace(/\\(['"`])/g, '$1') ?? null;

const MODIFIERS = new Set(['', '.only', '.skip', '.fixme', '.fail', '.fail.only']);

/** Every `test('title', ...)`, with its range, steps and a hash that ignores formatting and the title. */
export function findTests(file) {
  const tests = [];
  for (const match of file.mask.matchAll(/(?<![.\w$])test((?:\.\w+)*)\s*\(/g)) {
    if (!MODIFIERS.has(match[1])) continue;
    const open = match.index + match[0].length - 1;
    const end = closing(file.mask, open);
    const args = splitArguments(file, open, end);
    const title = literal(args[0] ?? '');
    // `test.skip(condition, 'why')` is a call inside a test, not a test.
    if (title === null || args.length < 2 || !/=>|\bfunction\b/.test(args.at(-1))) continue;
    const body = tidy(file.code.slice(match.index, end)).replace(args[0], '');
    tests.push({
      title: title.replace(/\s+/g, ' ').trim(),
      start: match.index,
      end,
      line: lineAt(file.source, match.index),
      hash: createHash('sha256').update(body).digest('hex').slice(0, 16),
      steps: findSteps(file, match.index, end),
    });
  }
  return tests;
}

function findSteps(file, from, to) {
  const steps = [];
  for (const match of file.mask.slice(from, to).matchAll(/(?<![.\w$])test\.step\s*\(/g)) {
    const open = from + match.index + match[0].length - 1;
    const end = closing(file.mask, open);
    const title = literal(splitArguments(file, open, end)[0] ?? '');
    if (title !== null) steps.push({ title, start: open, end, line: lineAt(file.source, open) });
  }
  return steps;
}

const NOT_A_FUNCTION = new Set(['if', 'for', 'while', 'switch', 'catch', 'function', 'return', 'super', 'constructor']);

/** Named functions, methods and arrow constants that have a block body. */
export function findFunctions(file) {
  const functions = [];
  const add = (name, start, open) => {
    const close = closing(file.mask, open);
    // An object in the return type (`Promise<{ a: string }>`) is not the body.
    const after = /^\s*(?::[^;={}]*?(?:\{[^{}]*\}[^;={}]*?)*?)?(?:=>\s*)?(?<![<:|&,]\s*)\{/.exec(
      file.mask.slice(close + 1),
    );
    if (!after || NOT_A_FUNCTION.has(name)) return;
    functions.push({ name, start, end: closing(file.mask, close + after[0].length) });
  };
  for (const match of file.mask.matchAll(/(?<![.\w$])([\w$]+)\s*(?:<[^<>()]*>)?\(/g)) {
    add(match[1], match.index, match.index + match[0].length - 1);
  }
  const arrow = /\b(?:const|let|readonly)\s+([\w$]+)\s*(?::[^=;]*)?=\s*(?:async\s*)?(?:<[^<>()]*>\s*)?\(/g;
  for (const match of file.mask.matchAll(arrow)) add(match[1], match.index, match.index + match[0].length - 1);
  return functions;
}

/**
 * Every `expect(...).matcher(...)` and every call to a helper such as `page.expectTotal(...)`
 * between two indexes. `helper` is the pattern a helper's name matches.
 */
export function findAssertions(file, helper, from = 0, to = file.mask.length) {
  const found = [];
  const area = file.mask.slice(from, to);
  for (const match of area.matchAll(/(?<![.\w$])expect(?:\.(?:soft|poll))?\s*\(/g)) {
    const start = from + match.index;
    const open = start + match[0].length - 1;
    let end = closing(file.mask, open);
    const subject = splitArguments(file, open, end)[0] ?? '';
    const chain = [];
    let args = null;
    for (;;) {
      const link = /^\s*\.\s*([\w$]+)\s*(\()?/.exec(file.mask.slice(end + 1, end + 400));
      if (!link) break;
      chain.push(link[1]);
      end += link[0].length;
      if (!link[2]) continue;
      const close = closing(file.mask, end);
      args = splitArguments(file, end, close);
      end = close;
      break;
    }
    if (args === null) continue;
    const matcher = chain.pop();
    found.push({ subject, matcher, not: chain.includes('not'), args, start, end });
  }
  for (const match of area.matchAll(new RegExp(`(?<![\\w$])((?:[\\w$]+\\.)*)(${helper})\\s*\\(`, 'g'))) {
    const start = from + match.index;
    const open = start + match[0].length - 1;
    const close = closing(file.mask, open);
    // A declaration, not a call.
    if (/^\s*(?::[^;={}]*)?\{/.test(file.mask.slice(close + 1, close + 300))) continue;
    if (/\bfunction\s*$/.test(file.mask.slice(Math.max(0, start - 20), start))) continue;
    found.push({
      subject: `${match[1]}${match[2]}`,
      matcher: null,
      not: false,
      args: splitArguments(file, open, close),
      start,
      end: close,
    });
  }
  return found
    .sort((a, b) => a.start - b.start)
    .map(item => ({
      ...item,
      line: lineAt(file.source, item.start),
      text: item.matcher
        ? `expect(${item.subject})${item.not ? '.not' : ''}.${item.matcher}(${item.args.join(', ')})`
        : `${item.subject}(${item.args.join(', ')})`,
    }));
}

/** Exported constants with the literal values they hold, for seeded and expected data. */
export function findConstants(file) {
  const constants = [];
  for (const match of file.mask.matchAll(/^export const ([\w$]+)/gm)) {
    let end = match.index + match[0].length;
    while (end < file.mask.length && file.mask[end] !== ';') {
      if (CLOSES[file.mask[end]]) end = closing(file.mask, end);
      end += 1;
    }
    const text = file.code.slice(match.index + match[0].length, end);
    const values = text.match(/'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`[^`]*`|(?<![\w$.])-?\d[\d_.]*/g) ?? [];
    constants.push({ name: match[1], line: lineAt(file.source, match.index), values });
  }
  return constants;
}
