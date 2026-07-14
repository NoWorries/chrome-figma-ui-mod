#!/usr/bin/env node
/**
 * Print GitHub Release notes (markdown) for a given version.
 *
 * Reads the per-version block from page.html's "Updates" section and converts
 * it to clean markdown: the release date as the first line, then one `- ` bullet
 * per `<li>`. Inline tags (<b>, <code>, <a href>) are reduced to plain
 * markdown. Exits non-zero if the version block is not found.
 *
 * Usage: node scripts/extract-release-notes.mjs <version>
 *   e.g. node scripts/extract-release-notes.mjs 1.6.8
 */

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');

const version = process.argv[2];
if (!version) {
  console.error('Usage: node scripts/extract-release-notes.mjs <version>');
  process.exit(1);
}

const html = readFileSync(join(root, 'page.html'), 'utf8');

// Match a single version block: <p><b>vX.Y.Z</b> - {date} ... </ul></p>
// Non-greedy up to the first closing </ul></p> so we grab only this version.
const escaped = version.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const blockRe = new RegExp(
  `<p>\\s*<b>v${escaped}</b>\\s*-\\s*([\\s\\S]*?)</ul>\\s*</p>`,
  'i',
);
const match = html.match(blockRe);
if (!match) {
  console.error(`Could not find a changelog block for v${version} in page.html`);
  process.exit(1);
}

const block = match[1];

// Date: everything before the opening <ul>.
const datePart = block.split(/<ul>/i)[0] ?? '';
const date = stripTags(datePart).trim();

// Bullets: each <li>...</li> inside the block.
const items = [...block.matchAll(/<li>([\s\S]*?)<\/li>/gi)].map((m) =>
  stripTags(m[1]).replace(/\s+/g, ' ').trim(),
);

if (items.length === 0) {
  console.error(`Found the v${version} block but it has no <li> items`);
  process.exit(1);
}

const lines = [];
if (date) lines.push(`_${date}_`, '');
for (const item of items) {
  if (item) lines.push(`- ${item}`);
}
process.stdout.write(lines.join('\n') + '\n');

/** Reduce inline HTML to plain markdown text. */
function stripTags(input) {
  return input
    .replace(/<a\s+[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, '[$2]($1)')
    .replace(/<\/?(?:b|strong)>/gi, '**')
    .replace(/<code>([\s\S]*?)<\/code>/gi, '`$1`')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#128202;|&#128161;|&#128200;/g, '')
    .replace(/&nbsp;/g, ' ');
}
