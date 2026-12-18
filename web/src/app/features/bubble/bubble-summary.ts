import { Bubble, OutletReading, Share } from '../../core/api/models';
import { percent } from '../../core/format';
import { ShareBlock } from '../../shared/share-blocks/share-blocks';

/** Below this share of the readings, an outlet joins the others: its block would be too thin for its name. */
const MIN_BLOCK = 0.08;

/** "A lot of" a topic means at least ten points more than what is published; "little", five points less. */
const MIN_OVER = 0.1;
const MIN_UNDER = 0.05;

/** The outlets that make up most of the reading. */
export interface Concentration {
  /** "Three outlets make up 47 % of your reading". */
  title: string;
  /** The main outlets, then the others together. */
  blocks: ShareBlock[];
}

/** The topics read the most and the least compared with what is published. */
export interface TopicGap {
  over: Share;
  under: Share;
}

/** Sums up which outlets make up the reading; null when none stands out. */
export function concentration(bubble: Bubble): Concentration | null {
  const outlets = bubble.top_outlets.filter((o) => o.share >= MIN_BLOCK);
  if (!outlets.length) {
    return null;
  }
  const counted = Math.min(outlets.length, 3);
  const sum = (list: OutletReading[]) => list.reduce((total, o) => total + o.share, 0);
  const who = ['One outlet makes', 'Two outlets make', 'Three outlets make'][counted - 1];
  const share = Math.round(sum(outlets.slice(0, counted)) * 100);
  const left = bubble.reading_count - outlets.reduce((total, o) => total + o.readings, 0);
  const all = left === 0 && outlets.length === counted;
  const blocks = outlets.map((o, i) => ({
    name: o.name,
    figure: percent(o.share),
    share: o.share,
    main: i < counted,
  }));
  if (left > 0) {
    const others = 1 - sum(outlets);
    blocks.push({ name: 'Other outlets', figure: percent(others), share: others, main: false });
  }
  return { title: `${who} up ${all ? 'all' : `${share} %`} of your reading`, blocks };
}

/** Finds the topics with the largest gaps, one each way; null when none is worth a title. */
export function topicGap(categories: Share[]): TopicGap | null {
  const gap = (s: Share) => s.read_share - s.available_share;
  const topics = categories.filter((s) => s.key !== 'none').sort((a, b) => gap(b) - gap(a));
  const over = topics[0];
  const under = topics[topics.length - 1];
  return topics.length > 1 && gap(over) >= MIN_OVER && gap(under) <= -MIN_UNDER
    ? { over, under }
    : null;
}
