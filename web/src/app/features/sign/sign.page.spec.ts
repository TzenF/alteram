import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { GO_TO } from '../../core/session';
import { SignPage } from './sign.page';

describe('SignPage', () => {
  const goTo = vi.fn();
  let http: HttpTestingController;

  function render(creates: boolean, next?: string) {
    goTo.mockClear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: GO_TO, useValue: goTo },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(SignPage);
    fixture.componentRef.setInput('creates', creates);
    fixture.componentRef.setInput('next', next);
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    const get = <T extends HTMLElement>(testid: string) =>
      page.querySelector<T>(`[data-testid="${testid}"]`)!;
    /** Fills the form without events, as some password managers do, and sends it. */
    const send = (name: string, password: string) => {
      get<HTMLInputElement>('name').value = name;
      get<HTMLInputElement>('password').value = password;
      get('sign-form').dispatchEvent(new SubmitEvent('submit', { cancelable: true }));
      fixture.detectChanges();
    };
    return { fixture, page, get, send };
  }

  it('creates an account, then opens the first page', () => {
    const { page, get, send } = render(true);
    expect(page.querySelector('h1')?.textContent).toBe('Create an account');
    const password = get<HTMLInputElement>('password');
    expect([password.autocomplete, password.minLength]).toEqual(['new-password', 12]);
    send('Ada', 'a long password');
    expect(get<HTMLButtonElement>('submit').disabled).toBe(true);
    const request = http.expectOne('/api/auth/sign-up');
    expect(request.request.body).toEqual({ name: 'Ada', password: 'a long password' });
    request.flush({ name: 'Ada', is_owner: true });
    expect(goTo).toHaveBeenCalledExactlyOnceWith(`${location.origin}/`);
  });

  it('signs in, then returns to the page wanted', () => {
    const { page, get, send } = render(false, '/bubble?days=30');
    expect(page.querySelector('h1')?.textContent).toBe('Sign in');
    expect(get<HTMLInputElement>('password').autocomplete).toBe('current-password');
    send('Ada', 'a long password');
    http.expectOne('/api/auth/sign-in').flush({ name: 'Ada', is_owner: true });
    expect(goTo).toHaveBeenCalledExactlyOnceWith(`${location.origin}/bubble?days=30`);
  });

  it.each([
    [401, 'Wrong name or password'],
    [409, 'This name is taken'],
    [422, 'Check the name'],
    [429, 'Wait 15 minutes'],
    [502, 'Is the API running?'],
  ])('explains a refusal (%i), and lets the reader try again', (status, message) => {
    const { fixture, get, send } = render(false);
    send('Ada', 'wrong');
    http.expectOne('/api/auth/sign-in').flush(null, { status, statusText: 'Refused' });
    fixture.detectChanges();
    expect(get('error').textContent).toContain(message);
    expect(get<HTMLButtonElement>('submit').disabled).toBe(false);
    expect(goTo).not.toHaveBeenCalled();
  });

  it('can show the password typed', () => {
    const { fixture, get } = render(true);
    get('show-password').click();
    fixture.detectChanges();
    expect(get<HTMLInputElement>('password').type).toBe('text');
    expect(get('show-password').getAttribute('aria-pressed')).toBe('true');
  });
});
