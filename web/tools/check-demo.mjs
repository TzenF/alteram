// Checks the online demo once built, without a browser: a missing file only shows once published.
// Usage: node tools/check-demo.mjs <folder of the built demo>   (see `make check-demo`)

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const folder = process.argv[2];
// What is missing or broken, and the first file that needs it.
const problems = new Map();

/** Notes a file that should be there and is not. */
function expectFile(path, from) {
  if (!problems.has(path) && !existsSync(join(folder, path))) {
    problems.set(path, `missing, named by ${from}`);
  }
}

/** Finds the id of every event named in a file of the demo, wherever it is. */
function* eventIds(value) {
  if (value && typeof value === 'object') {
    if (value.event_id) {
      yield value.event_id;
    } else if (value.id && 'source_count' in value) {
      yield value.id;
    }
    for (const inside of Object.values(value)) {
      yield* eventIds(inside);
    }
  }
}

// The scripts, styles and images of each page, and the image of the link previews.
const pages = readdirSync(folder, { recursive: true }).filter((path) => path.endsWith('.html'));
for (const page of pages) {
  const html = readFileSync(join(folder, page), 'utf8');
  const base = html.match(/<base href="([^"]+)"/)[1];
  const image = html.match(/property="og:image" content="([^"]+)"/)[1];
  expectFile(new URL(image).pathname.replace(base, ''), page);
  for (const [, path] of html.matchAll(/(?:src|href)="([^"#:]+\.[a-z0-9]+)"/g)) {
    expectFile(path, page);
  }
}

// The data: every file can be read, and every event named has its data and its page.
const data = readdirSync(join(folder, 'demo'), { recursive: true }).filter((path) =>
  path.endsWith('.json'),
);
let events = 0;
for (const path of data) {
  try {
    for (const id of eventIds(JSON.parse(readFileSync(join(folder, 'demo', path), 'utf8')))) {
      events += 1;
      expectFile(join('demo', 'events', `${id}.json`), path);
      expectFile(join('events', `${id}.html`), path);
    }
  } catch (error) {
    problems.set(path, error.message);
  }
}

if (!pages.length || !events) {
  problems.set(folder, 'no page or no event found: is it the right folder?');
}
if (problems.size) {
  const lines = [...problems].map(([path, problem]) => `${path}: ${problem}`);
  console.error(lines.slice(0, 20).join('\n'));
  process.exit(1);
}
console.log(
  `${pages.length} pages, ${data.length} data files, ${events} links to events: all there`,
);
