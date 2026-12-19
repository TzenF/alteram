import { DOCUMENT, Injectable, InjectionToken, inject, signal } from '@angular/core';
import { Observable, catchError, of, tap } from 'rxjs';
import { AlteramApi } from './api/alteram-api';
import { Me } from './api/models';

/** Leaves the current page for another address and loads everything again: nothing of a reader stays in memory. */
export const GO_TO = new InjectionToken<(url: string) => void>('go to', {
  factory: () => {
    const { location } = inject(DOCUMENT);
    return (url) => location.assign(url);
  },
});

/** The reader of the online demo, who has no account. */
const SAMPLE_READER: Me = { name: 'Sample reader', is_owner: false };

/** Who is signed in. */
@Injectable({ providedIn: 'root' })
export class Session {
  private readonly api = inject(AlteramApi);
  private readonly goTo = inject(GO_TO);
  private readonly reader = signal<Me | null>(null);

  /** The reader, or null when nobody is signed in. */
  readonly me = this.reader.asReadonly();

  /** Asks who is signed in, before the first page is shown; without an answer, nobody is. */
  load(): Observable<unknown> {
    return this.api.me().pipe(
      catchError(() => of(null)),
      tap((me) => this.reader.set(me)),
    );
  }

  /** Enters the online demo as its sample reader. */
  enterDemo(): void {
    this.reader.set(SAMPLE_READER);
  }

  /** Signs out, then shows the welcome page. */
  signOut(): void {
    this.api.signOut().subscribe(() => this.goTo('/'));
  }
}
