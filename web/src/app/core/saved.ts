import { Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, fromEvent, startWith, switchMap, tap } from 'rxjs';
import { AlteramApi } from './api/alteram-api';
import { SavedItems, SavedKind } from './api/models';
import { LOADING, Loaded, loaded, valueOr } from './loaded';

/** What the reader keeps for later, shared by every page so that all buttons agree. */
@Injectable({ providedIn: 'root' })
export class Saved {
  private readonly api = inject(AlteramApi);
  private readonly request = signal<Loaded<SavedItems>>(LOADING);

  /** Loading, error or ready. */
  readonly state = computed(() => this.request().state);

  /** Every saved item (empty until loaded). */
  readonly items = computed(() => valueOr(this.request(), { events: [], articles: [] }));

  /** The items still to read, as "kind/id". */
  private readonly toRead = computed(() => {
    const { events, articles } = this.items();
    return new Set([
      ...events.filter((e) => !e.read_at).map((e) => `events/${e.id}`),
      ...articles.filter((a) => !a.read_at).map((a) => `articles/${a.id}`),
    ]);
  });

  constructor() {
    // Articles open in another tab, which marks them as read: coming back to this one refreshes the list.
    fromEvent(window, 'focus')
      .pipe(
        startWith(null),
        switchMap(() => loaded(this.api.saved())),
        takeUntilDestroyed(),
      )
      .subscribe((request) => this.show(request));
  }

  /** Tells whether an item is kept and still to read. */
  isToRead(kind: SavedKind, id: string): boolean {
    return this.toRead().has(`${kind}/${id}`);
  }

  /** Keeps an item for later, or puts back one already read. */
  save(kind: SavedKind, id: string): Observable<unknown> {
    return this.thenReload(this.api.save(kind, id));
  }

  /** Marks a kept item as read. */
  markRead(kind: SavedKind, id: string): Observable<unknown> {
    return this.thenReload(this.api.markSavedRead(kind, id));
  }

  /** Removes a kept item. */
  remove(kind: SavedKind, id: string): Observable<unknown> {
    return this.thenReload(this.api.removeSaved(kind, id));
  }

  /** Runs a change, then loads the list again. */
  private thenReload(change: Observable<void>): Observable<unknown> {
    return change.pipe(
      switchMap(() => loaded(this.api.saved())),
      tap((request) => this.show(request)),
    );
  }

  /** Shows a new answer; a failed refresh keeps the list already there. */
  private show(request: Loaded<SavedItems>): void {
    if (request.state === 'ready' || this.request().state !== 'ready') {
      this.request.set(request);
    }
  }
}
