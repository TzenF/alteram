import { Observable, catchError, map, of } from 'rxjs';

/** The state of a request: still loading, failed, or ready with its value. */
export type Loaded<T> = { state: 'loading' } | { state: 'error' } | { state: 'ready'; value: T };

/** The initial state of every request. */
export const LOADING = { state: 'loading' } as const;

/** Turns a request into its states, so a page can show loading, error or the value. */
export function loaded<T>(source: Observable<T>): Observable<Loaded<T>> {
  return source.pipe(
    map((value): Loaded<T> => ({ state: 'ready', value })),
    catchError(() => of<Loaded<T>>({ state: 'error' })),
  );
}

/** Returns the value of a ready request, or the fallback otherwise. */
export function valueOr<T>(request: Loaded<T>, fallback: T): T {
  return request.state === 'ready' ? request.value : fallback;
}
