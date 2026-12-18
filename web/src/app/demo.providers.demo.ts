import { Provider } from '@angular/core';
import meta from '../../demo/meta.json';
import { AlteramApi } from './core/api/alteram-api';
import { DemoApi } from './core/api/demo-api';
import { DEMO, NOW } from './core/demo';

const takenAt = new Date(meta.taken_at);

/** Turns the application into the online demo: a frozen copy of the data, and no server. */
export const DEMO_PROVIDERS: Provider[] = [
  { provide: DEMO, useValue: { takenAt } },
  { provide: NOW, useValue: () => takenAt },
  { provide: AlteramApi, useClass: DemoApi },
];
