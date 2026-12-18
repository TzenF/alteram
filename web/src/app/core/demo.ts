import { InjectionToken } from '@angular/core';

/** What the online demo says about itself. */
export interface DemoInfo {
  /** When its copy of the data was made. */
  takenAt: Date;
}

/** The online demo, or null in the real application. */
export const DEMO = new InjectionToken<DemoInfo | null>('demo', { factory: () => null });

/** The clock used to tell how old things are: the demo stops it at the time of its copy. */
export const NOW = new InjectionToken<() => Date>('now', { factory: () => () => new Date() });
