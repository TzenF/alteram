import { Category, FeedHealth } from '../../core/api/models';
import { countryInSentence, countryName } from '../../core/format';
import { ShareBlock } from '../../shared/share-blocks/share-blocks';

/** One outlet with some of its feeds. */
export interface OutletFeeds {
  name: string;
  feeds: FeedHealth[];
}

/** A category with the number of outlets followed in it. */
export interface CategoryCount extends Category {
  outlets: number;
}

/** How the outlets followed are spread between countries. */
export interface CountrySpread {
  /** "91 of your 98 outlets are in France, the US and the UK". */
  title: string;
  blocks: ShareBlock[];
  /** The countries grouped in the last block, the most present first; empty when none is. */
  others: string[];
}

/** This many countries get their own block; the others share one. */
const MAIN_COUNTRIES = 3;

/** Counts the distinct outlets of these feeds: several feeds of an outlet count once. */
export function countOutlets(feeds: FeedHealth[]): number {
  return new Set(feeds.map((f) => f.name)).size;
}

/** Counts the outlets with an active feed in each category, in display order: a change never moves a block. */
export function categoryCounts(feeds: FeedHealth[], categories: Category[]): CategoryCount[] {
  return categories.map((category) => ({
    ...category,
    outlets: countOutlets(feeds.filter((f) => f.active && f.categories.includes(category.slug))),
  }));
}

/** Groups a category's feeds by outlet, in alphabetical order, outlets without an active feed last. */
export function outletsIn(feeds: FeedHealth[], category: string): OutletFeeds[] {
  const groups = new Map<string, FeedHealth[]>();
  for (const feed of feeds.filter((f) => f.categories.includes(category))) {
    groups.set(feed.name, [...(groups.get(feed.name) ?? []), feed]);
  }
  const inactive = (outlet: OutletFeeds) => Number(!outlet.feeds.some((f) => f.active));
  return [...groups]
    .map(([name, group]) => ({ name, feeds: group }))
    .sort((a, b) => inactive(a) - inactive(b) || a.name.localeCompare(b.name));
}

/** Sums up which countries these feeds' outlets are in; null without feeds. */
export function countrySpread(feeds: FeedHealth[]): CountrySpread | null {
  const countries = [...new Map(feeds.map((f) => [f.name, f.country])).values()];
  const total = countries.length;
  if (!total) {
    return null;
  }
  const count = (code: string) => countries.filter((c) => c === code).length;
  const ranked = [...new Set(countries)].sort((a, b) => count(b) - count(a) || a.localeCompare(b));
  const main = ranked.slice(0, MAIN_COUNTRIES);
  const others = ranked.slice(MAIN_COUNTRIES);
  const inMain = main.reduce((sum, code) => sum + count(code), 0);
  const blocks = main.map((code) => block(countryName(code), count(code), total, true));
  if (others.length) {
    blocks.push(block('Other', total - inMain, total, false));
  }
  const who = others.length ? `${inMain} of your ${total} outlets are` : 'All your outlets are';
  return {
    title: `${who} in ${joinNames(main.map(countryInSentence))}`,
    blocks,
    others: others.map(countryName),
  };
}

/** Builds the block of a group of outlets. */
function block(name: string, outlets: number, total: number, main: boolean): ShareBlock {
  return { name, figure: `${outlets}`, share: outlets / total, main };
}

/** Joins names into a sentence: "France, the US and the UK". */
function joinNames(names: string[]): string {
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

/** Explains in words why a feed could not be read; an unknown error is given as it is. */
export function feedProblem(error: string): string {
  const code = /error '(\d{3})/.exec(error)?.[1];
  if (code === '429') {
    return 'The site asks us to slow down (error 429).';
  }
  if (code === '401' || code === '403') {
    return `The site refuses our requests (error ${code}).`;
  }
  if (code === '404' || code === '410') {
    return `There is nothing at this address (error ${code}).`;
  }
  if (code?.startsWith('5')) {
    return `The site is having problems (error ${code}).`;
  }
  if (/^\w*Timeout/.test(error)) {
    return 'The site took too long to answer.';
  }
  if (error.startsWith('ConnectError')) {
    return 'The site could not be reached.';
  }
  return error === 'no usable entries' ? 'No article was found at this address.' : error;
}
