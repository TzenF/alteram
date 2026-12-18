import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./features/events/events.page').then((m) => m.EventsPage),
    title: 'Alteram',
  },
  {
    path: 'events/:id',
    loadComponent: () => import('./features/event/event.page').then((m) => m.EventPage),
    title: 'Event – Alteram',
  },
  {
    path: 'later',
    loadComponent: () => import('./features/saved/saved.page').then((m) => m.SavedPage),
    title: 'Read later – Alteram',
  },
  {
    path: 'bubble',
    loadComponent: () => import('./features/bubble/bubble.page').then((m) => m.BubblePage),
    title: 'My bubble – Alteram',
  },
  {
    path: 'sources',
    loadComponent: () => import('./features/sources/sources.page').then((m) => m.SourcesPage),
    title: 'Sources – Alteram',
  },
  { path: '**', redirectTo: '' },
];
