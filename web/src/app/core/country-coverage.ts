import { EventDetail } from './api/models';
import { countryInSentence, countryName } from './format';

/** How the outlets of one country (or of several small ones) covered an event. */
export interface Place {
  name: string;
  covered: number;
  expected: number;
  /** Covered share, from 0 to 1. */
  share: number;
  /** The outlets that covered it. */
  outlets: string[];
}

/** An event's coverage by country, with a sentence that sums it up. */
export interface CountryCoverage {
  title: string;
  places: Place[];
}

/** At most this many tiles; the smaller countries share the last one. */
const TILES = 4;

/** A share means little below this many expected outlets. */
const MIN_OUTLETS = 3;

/** Groups an event's outlets by country; null when they all come from the same one. */
export function countryCoverage(event: EventDetail): CountryCoverage | null {
  const codes = [...event.sources, ...event.missing_sources].map((s) => s.country);
  const expected = (code: string) => codes.filter((c) => c === code).length;
  const countries = [...new Set(codes)].sort(
    (a, b) => expected(b) - expected(a) || a.localeCompare(b),
  );
  if (countries.length < 2) {
    return null;
  }
  const place = (name: string, group: string[]): Place => {
    const outlets = event.sources.filter((s) => group.includes(s.country)).map((s) => s.name);
    const total = codes.filter((c) => group.includes(c)).length;
    return {
      name,
      covered: outlets.length,
      expected: total,
      share: outlets.length / total,
      outlets,
    };
  };
  const alone = countries.length > TILES ? countries.slice(0, TILES - 1) : countries;
  const others = countries.slice(alone.length);
  const places = alone.map((code) => place(countryName(code), [code]));
  if (others.length) {
    places.push(place('Elsewhere', others));
  }

  const ranked = countries
    .filter((code) => expected(code) >= MIN_OUTLETS)
    .map((code) => ({ code, share: place('', [code]).share }))
    .sort((a, b) => b.share - a.share);
  return { title: title(ranked), places };
}

/** Says where an event was covered most and least, from shares in decreasing order; a tie names no country. */
function title(ranked: { code: string; share: number }[]): string {
  if (ranked.length < 2) {
    return 'Country by country';
  }
  const last = ranked.length - 1;
  const most = ranked[0].share > ranked[1].share ? countryInSentence(ranked[0].code) : null;
  const least =
    ranked[last].share < ranked[last - 1].share ? countryInSentence(ranked[last].code) : null;
  if (most && least) {
    return `Most covered in ${most}, least in ${least}`;
  }
  if (most) {
    return `Most covered in ${most}`;
  }
  return least ? `Least covered in ${least}` : 'Country by country';
}
