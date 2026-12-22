#!/usr/bin/env node
/**
 * Every relative Markdown link and every symlink must resolve.
 *
 *   node scripts/check-links.mjs [dir ...]   default: the kit; exit 1 on a broken link
 *
 * Checks [text](relative/path) and [text](relative/path#anchor) in *.md files. URLs,
 * mail links, pure #anchors and links inside code spans or fenced blocks are skipped.
 * Placeholder links that contain `{` or `<` are skipped too.
 */
import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const roots = process.argv.slice(2).map(d => path.resolve(d));
if (roots.length === 0) roots.push(KIT);
const SKIP_DIRS = new Set(['node_modules', '.git', 'test-results', 'playwright-report', 'build', '.browser']);

function* walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    // Local `claude plugin eval` reports: gitignored, and they hold this machine's paths.
    if (entry.name === 'results' && path.basename(dir) === 'evals') continue;
    const full = path.join(dir, entry.name);
    if (entry.isSymbolicLink()) yield { full, link: true };
    else if (entry.isDirectory()) yield* walk(full);
    else if (entry.isFile()) yield { full, link: false };
  }
}

const LINK = /(?<!!)\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
const problems = [];

function checkMarkdown(file) {
  let fenced = false;
  readFileSync(file, 'utf8')
    .split('\n')
    .forEach((line, i) => {
      if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
      if (fenced) return;
      const prose = line.replace(/`[^`]*`/g, '');
      for (const [, target] of prose.matchAll(LINK)) {
        if (/^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith('#') || /[{<]/.test(target)) continue;
        const clean = decodeURI(target.split('#')[0]);
        if (!clean) continue;
        if (!existsSync(path.resolve(path.dirname(file), clean))) {
          problems.push(`${path.relative(process.cwd(), file)}:${i + 1}  broken link: ${target}`);
        }
      }
    });
}

for (const root of roots) {
  for (const { full, link } of walk(root)) {
    if (link) {
      if (!existsSync(full)) problems.push(`${path.relative(process.cwd(), full)}  broken symlink`);
      else if (lstatSync(full).isSymbolicLink() && full.endsWith('.md')) checkMarkdown(full);
      continue;
    }
    if (full.endsWith('.md')) checkMarkdown(full);
  }
}

if (problems.length) {
  console.error(`check-links: ${problems.length} problem${problems.length === 1 ? '' : 's'}:\n${problems.join('\n')}`);
  process.exit(1);
}
console.log(`check-links: every link resolves (${roots.map(r => path.relative(process.cwd(), r) || '.').join(', ')}).`);
