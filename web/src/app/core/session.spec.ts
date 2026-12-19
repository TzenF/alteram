import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { GO_TO, Session } from './session';

describe('Session', () => {
  const goTo = vi.fn();
  let http: HttpTestingController;
  let session: Session;

  beforeEach(() => {
    goTo.mockClear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: GO_TO, useValue: goTo },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    session = TestBed.inject(Session);
  });

  it('knows who is signed in once loaded', () => {
    expect(session.me()).toBeNull();
    session.load().subscribe();
    http.expectOne('/api/auth/me').flush({ name: 'Ada', is_owner: true });
    expect(session.me()).toEqual({ name: 'Ada', is_owner: true });
  });

  it('still lets the application start when the API does not answer', () => {
    const started = vi.fn();
    session.load().subscribe({ complete: started });
    http.expectOne('/api/auth/me').flush(null, { status: 502, statusText: 'Bad Gateway' });
    expect(started).toHaveBeenCalledOnce();
    expect(session.me()).toBeNull();
  });

  it('loads the welcome page anew after signing out, and only then', () => {
    session.signOut();
    const request = http.expectOne('/api/auth/sign-out');
    expect(goTo).not.toHaveBeenCalled();
    request.flush(null);
    expect(goTo).toHaveBeenCalledExactlyOnceWith('/');
  });
});
