import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { DEMO } from './demo';
import { GO_TO, Session } from './session';
import {
  endedSession,
  pageAfterSignIn,
  readersOnly,
  signedIn,
  visitorsOnly,
} from './session.guards';

@Component({ selector: 'app-test-events', template: 'events' })
class Events {}

@Component({ selector: 'app-test-landing', template: 'welcome' })
class Landing {}

@Component({ selector: 'app-test-sign', template: 'sign in' })
class Sign {}

describe('session guards', () => {
  const goTo = vi.fn();

  function setUp(demo: boolean) {
    goTo.mockClear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([endedSession])),
        provideHttpClientTesting(),
        { provide: GO_TO, useValue: goTo },
        { provide: DEMO, useValue: demo ? { takenAt: new Date() } : null },
        provideRouter([
          { path: '', canMatch: [signedIn], component: Events },
          { path: '', pathMatch: 'full', component: Landing },
          { path: 'sign-in', canMatch: [visitorsOnly], component: Sign },
          { path: 'bubble', canActivate: [readersOnly], component: Events },
          { path: '**', redirectTo: '' },
        ]),
      ],
    });
  }

  /** Opens an address; returns the address reached and what it shows. */
  async function open(url: string): Promise<string[]> {
    const harness = await RouterTestingHarness.create(url);
    return [TestBed.inject(Router).url, harness.routeNativeElement!.textContent!];
  }

  /** Signs a reader in. */
  function signIn(): void {
    TestBed.inject(Session).load().subscribe();
    const me = { name: 'Ada', is_owner: true };
    TestBed.inject(HttpTestingController).expectOne('/api/auth/me').flush(me);
  }

  it('shows visitors the welcome page, and readers the events, at the same address', async () => {
    setUp(false);
    expect(await open('/')).toEqual(['/', 'welcome']);
    TestBed.resetTestingModule();
    setUp(false);
    signIn();
    expect(await open('/')).toEqual(['/', 'events']);
  });

  it('asks visitors to sign in, and keeps the page they wanted', async () => {
    setUp(false);
    expect(await open('/bubble?days=30')).toEqual([
      '/sign-in?next=%2Fbubble%3Fdays%3D30',
      'sign in',
    ]);
  });

  it('lets readers in, away from the sign-in page', async () => {
    setUp(false);
    signIn();
    expect(await open('/bubble')).toEqual(['/bubble', 'events']);
    TestBed.resetTestingModule();
    setUp(false);
    signIn();
    expect(await open('/sign-in')).toEqual(['/', 'events']);
  });

  it('lets anyone into the online demo by a direct link, and has no sign-in page there', async () => {
    setUp(true);
    expect(await open('/bubble')).toEqual(['/bubble', 'events']);
    TestBed.resetTestingModule();
    setUp(true);
    expect(await open('/sign-in')).toEqual(['/', 'welcome']);
  });

  it('goes to the sign-in page when the session has ended, but not after a wrong password', () => {
    setUp(false);
    const http = TestBed.inject(HttpTestingController);
    const refuse = (url: string, status: number) => {
      TestBed.inject(HttpClient).get(url).subscribe({ error: vi.fn() });
      http.expectOne(url).flush(null, { status, statusText: 'Refused' });
    };
    refuse('/api/auth/sign-in', 401);
    refuse('/api/events', 500);
    expect(goTo).not.toHaveBeenCalled();
    refuse('/api/events', 401);
    const here = encodeURIComponent(location.pathname + location.search);
    expect(goTo).toHaveBeenCalledExactlyOnceWith(`/sign-in?next=${here}`);
  });
});

describe('pageAfterSignIn', () => {
  const site = 'http://localhost:4201';

  it('returns to the page wanted, or to the first one', () => {
    expect(pageAfterSignIn('/bubble?days=30', site)).toBe(`${site}/bubble?days=30`);
    expect(pageAfterSignIn('/api/articles/a1/open', site)).toBe(`${site}/api/articles/a1/open`);
    expect(pageAfterSignIn(undefined, site)).toBe(`${site}/`);
  });

  it('never leads to another site', () => {
    const elsewhere = [
      'https://elsewhere.test/',
      '//elsewhere.test/',
      '/\\elsewhere.test/',
      '/\t/elsewhere.test/',
      'javascript:alert(1)',
      'http://',
      'http://localhost:4200/',
    ];
    expect(elsewhere.map((next) => pageAfterSignIn(next, site))).toEqual(
      elsewhere.map(() => `${site}/`),
    );
    // Stays on this site: an address, not the path "//elsewhere.test", which would lead there.
    expect(pageAfterSignIn('/.//elsewhere.test', site)).toBe(`${site}//elsewhere.test`);
  });
});
