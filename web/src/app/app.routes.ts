import { Routes } from '@angular/router';
import { readersOnly, signedIn, visitorsOnly } from './core/session.guards';

export const routes: Routes = [
  {
    path: '',
    canMatch: [signedIn],
    loadComponent: () => import('./features/events/events.page').then((m) => m.EventsPage),
    title: 'Alteram',
  },
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./features/landing/landing.page').then((m) => m.LandingPage),
    title: 'Alteram, who covers a story and who doesn’t',
  },
  {
    path: 'sign-in',
    canMatch: [visitorsOnly],
    loadComponent: () => import('./features/sign/sign.page').then((m) => m.SignPage),
    data: { creates: false },
    title: 'Sign in – Alteram',
  },
  {
    path: 'sign-up',
    canMatch: [visitorsOnly],
    loadComponent: () => import('./features/sign/sign.page').then((m) => m.SignPage),
    data: { creates: true },
    title: 'Create an account – Alteram',
  },
  {
    path: 'events/:id',
    canActivate: [readersOnly],
    loadComponent: () => import('./features/event/event.page').then((m) => m.EventPage),
    title: 'Event – Alteram',
  },
  {
    path: 'later',
    canActivate: [readersOnly],
    loadComponent: () => import('./features/saved/saved.page').then((m) => m.SavedPage),
    title: 'Read later – Alteram',
  },
  {
    path: 'bubble',
    canActivate: [readersOnly],
    loadComponent: () => import('./features/bubble/bubble.page').then((m) => m.BubblePage),
    title: 'My bubble – Alteram',
  },
  {
    path: 'sources',
    canActivate: [readersOnly],
    loadComponent: () => import('./features/sources/sources.page').then((m) => m.SourcesPage),
    title: 'Sources – Alteram',
  },
  { path: '**', redirectTo: '' },
];
