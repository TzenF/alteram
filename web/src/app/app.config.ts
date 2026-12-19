import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import { routes } from './app.routes';
import { Session } from './core/session';
import { endedSession } from './core/session.guards';
import { DEMO_PROVIDERS } from './demo.providers';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      withComponentInputBinding(),
      // A new page starts at its top; going back returns to where the reader was.
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled' }),
    ),
    provideHttpClient(withFetch(), withInterceptors([endedSession])),
    // Known before the first page is picked: "/" depends on it.
    provideAppInitializer(() => inject(Session).load()),
    DEMO_PROVIDERS,
  ],
};
