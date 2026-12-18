import { EventSummary } from './api/models';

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
export function coverage(event: EventSummary): Coverage {
  const expected = Math.max(event.expected_count, event.source_count, 1);
  const missing = expected - event.source_count;
  const share = event.source_count / expected;
  return { expected, missing, share, low: share < 0.5, narrow: missing / expected < 0.15 };
}
