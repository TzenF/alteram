import { CloseStory, EventSummary, MissingSource } from './api/models';

/** How much of an event's expected outlets covered it, ready to draw. */
export interface Coverage {
  /** Outlets expected to cover it, never fewer than those that did. */
  expected: number;
  /** Expected outlets that had nothing. */
  missing: number;
  /** Covered share, from 0 to 1. */
  share: number;
  /** Covered by less than half: the covered part is too thin to hold a title. */
  low: boolean;
  /** The missing part is too thin to hold its count. */
  narrow: boolean;
}

/** Computes an event's coverage from its counts. */
export function coverage(event: Pick<EventSummary, 'source_count' | 'expected_count'>): Coverage {
  const expected = Math.max(event.expected_count, event.source_count, 1);
  const missing = expected - event.source_count;
  const share = event.source_count / expected;
  return { expected, missing, share, low: share < 0.5, narrow: missing / expected < 0.15 };
}

/** Names an outlet that had nothing, saying so when its feed is failing: it may have covered the event. */
export function absentName(outlet: MissingSource): string {
  return outlet.feed_failing ? `${outlet.name} (feed failing)` : outlet.name;
}

/** The outlets absent from an event, apart from those that ran a close story in another one. */
export interface Absences {
  silent: MissingSource[];
  close: (MissingSource & { close_story: CloseStory })[];
}

/** Separates the outlets that had nothing from those that ran a close story. */
export function absences(outlets: MissingSource[]): Absences {
  return {
    silent: outlets.filter((o) => !o.close_story),
    close: outlets.filter((o): o is Absences['close'][number] => !!o.close_story),
  };
}

/** Says who was first, or nothing when it cannot be known. */
export function whoWasFirst(names: string[]): string {
  if (!names.length) {
    return '';
  }
  const others = names.length - 2;
  const who =
    names.length < 3
      ? names.join(' and ')
      : `${names[0]}, ${names[1]} and ${others} ${others === 1 ? 'other' : 'others'}`;
  return `${who} ${names.length === 1 ? 'was' : 'were'} first in your feeds.`;
}
