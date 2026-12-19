import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { DOCUMENT, inject } from '@angular/core';
import { CanActivateFn, CanMatchFn, Router } from '@angular/router';
import { tap } from 'rxjs';
import { DEMO } from './demo';
import { GO_TO, Session } from './session';

/** Lets readers in and sends visitors to the sign-in page, then back; anyone may enter the online demo. */
export const readersOnly: CanActivateFn = (_route, state) => {
  const session = inject(Session);
  if (session.me()) {
    return true;
  }
  if (inject(DEMO)) {
    session.enterDemo();
    return true;
  }
  return inject(Router).createUrlTree(['/sign-in'], { queryParams: { next: state.url } });
};

/** Picks the events rather than the welcome page for the address "/". */
export const signedIn: CanMatchFn = () => inject(Session).me() !== null;

/** Keeps the sign-in pages for visitors; the online demo has none. */
export const visitorsOnly: CanMatchFn = () =>
  inject(Session).me() === null && inject(DEMO) === null;

/** Goes to the sign-in page when the session has ended, then back to the current page. */
export const endedSession: HttpInterceptorFn = (request, next) => {
  const goTo = inject(GO_TO);
  const { location } = inject(DOCUMENT);
  return next(request).pipe(
    tap({
      error: (error: unknown) => {
        const ended = error instanceof HttpErrorResponse && error.status === 401;
        // A wrong password is a 401 too: the sign-in page explains that one itself.
        if (ended && !request.url.startsWith('/api/auth/')) {
          const here = encodeURIComponent(location.pathname + location.search);
          goTo(`/sign-in?next=${here}`);
        }
      },
    }),
  );
};

/** Returns the address to open after signing in: only one of this site, else the first page. */
export function pageAfterSignIn(next: string | null | undefined, origin: string): string {
  try {
    const url = new URL(next || '/', origin);
    // The whole address, not its path alone: "//elsewhere.com" is a valid path, and leads elsewhere.
    return url.origin === origin ? url.href : `${origin}/`;
  } catch {
    return `${origin}/`;
  }
}
