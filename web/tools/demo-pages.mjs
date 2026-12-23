// Gives each page of the online demo a file of its own: GitHub Pages has no router, and would answer 404.
// The pages of the events carry their headline, for whoever reads a shared link without running the application.
// Usage: node tools/demo-pages.mjs <folder of the built demo>   (see `make build-demo`)

import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const PAGES = ['later', 'bubble', 'sources', '404'];

const folder = process.argv[2];
const index = readFileSync(join(folder, 'index.html'), 'utf8');

/** Escapes a text placed in an element or an attribute. */
function escaped(text) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
}

/** Replaces the only match of a pattern, and stops the build when index.html no longer has it. */
function replaced(html, pattern, change) {
  if (html.match(new RegExp(pattern, 'g'))?.length !== 1) {
    throw new Error(`index.html should contain this once: ${pattern}`);
  }
  return html.replace(pattern, change);
}

/** Returns index.html with an event's headline and address. */
function eventPage(id, title) {
  const text = escaped(title);
  let html = replaced(index, /<title>[^<]*<\/title>/, () => `<title>${text} – Alteram</title>`);
  html = replaced(html, /(property="og:title" content=")[^"]*/, (_, start) => start + text);
  return replaced(
    html,
    /(property="og:url" content="[^"]*)/,
    (address) => `${address}events/${id}`,
  );
}

for (const page of PAGES) {
  writeFileSync(join(folder, `${page}.html`), index);
}

const files = readdirSync(join(folder, 'demo', 'events'));
mkdirSync(join(folder, 'events'), { recursive: true });
for (const file of files) {
  const { id, title } = JSON.parse(readFileSync(join(folder, 'demo', 'events', file), 'utf8'));
  writeFileSync(join(folder, 'events', `${id}.html`), eventPage(id, title));
}
console.log(`${PAGES.length} pages and ${files.length} events`);
