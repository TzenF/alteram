import { BlindSpot, Recommendations, Subject } from '../../core/api/models';
import { countryInSentence } from '../../core/format';

const list = new Intl.ListFormat('en-GB', { type: 'conjunction' });

/** Names a category inside a sentence. */
type Topic = (slug: string) => string;

/** Names a topic or a place inside a sentence: "sport", "the UK", "the other countries". */
export function subjectName({ kind, key }: Subject, topic: Topic): string {
  if (kind === 'category') {
    return topic(key);
  }
  return key === 'elsewhere' ? 'the other countries' : countryInSentence(key);
}

/** Says what the figure of a blind spot counts: "sport articles, instead of about 7". */
export function blindSpotTitle(spot: BlindSpot, mainCountries: string[], topic: Topic): string {
  const articles = Math.round(spot.readings) === 1 ? 'article' : 'articles';
  const instead = `instead of about ${Math.round(spot.expected)}`;
  if (spot.kind === 'category') {
    return `${topic(spot.key)} ${articles}, ${instead}`;
  }
  const place =
    spot.key === 'elsewhere'
      ? `outside ${list.format(mainCountries.map(countryInSentence))}`
      : countryInSentence(spot.key);
  return `${articles} from ${place}, ${instead}`;
}

/** What can be judged already, and what is next. */
export interface Progress {
  /** Nothing can be judged yet. */
  early: boolean;
  /** "France from about 11 articles, the US from about 21 and world news from about 23"; empty when all is judged. */
  next: string;
  /** Readings left before the next answer. */
  left: number;
  /** Readings made, as a share of those the next answer takes. */
  share: number;
}

/** Tells how far the reader is from the next topic or place that can be judged. */
export function progress(found: Recommendations, topic: Topic): Progress {
  const count = found.reading_count;
  const ahead = found.thresholds.filter((t) => t.readings > count);
  const goal = ahead[0]?.readings ?? count;
  return {
    early: ahead.length === found.thresholds.length,
    next: list.format(
      ahead
        .slice(0, 3)
        .map((t, i) => `${subjectName(t, topic)} from about ${t.readings}${i ? '' : ' articles'}`),
    ),
    left: goal - count,
    share: goal ? count / goal : 0,
  };
}
