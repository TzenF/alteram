import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { DEMO } from './core/demo';
import { Session } from './core/session';
import { signedIn } from './testing';

describe('App', () => {
  const takenAt = new Date(2026, 11, 18);
  const visitor = { provide: Session, useValue: { me: signal(null) } };

  async function render(...providers: unknown[]) {
    TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([]), ...(providers as [])],
    });
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    const get = (testid: string) => page.querySelector<HTMLElement>(`[data-testid="${testid}"]`);
    return { page, get };
  }

  it('shows readers the navigation, their name and a way out', async () => {
    const { page, get } = await render(signedIn());
    expect(get('masthead')?.textContent).toContain('Alteram');
    const links = Array.from(page.querySelectorAll('nav a')).map((a) => a.textContent?.trim());
    expect(links).toEqual(['Events', 'Read later', 'My bubble', 'Sources']);
    expect(get('reader')?.textContent).toBe('Ada');
    const signOut = vi.spyOn(TestBed.inject(Session), 'signOut');
    get('sign-out')!.click();
    expect(signOut).toHaveBeenCalledOnce();
    expect(get('demo')).toBeNull();
  });

  it('shows visitors a way in, and no navigation', async () => {
    const { page, get } = await render(visitor);
    expect(page.querySelector('nav')).toBeNull();
    expect(get('sign-in')?.getAttribute('href')).toBe('/sign-in');
  });

  it('says what the online demo is, which has no accounts', async () => {
    const demo = { provide: DEMO, useValue: { takenAt } };
    const inside = await render(signedIn(false), demo);
    expect(inside.get('demo')?.textContent).toContain('18 December 2026, seen by a made-up reader');
    expect(inside.page.querySelector('nav')).toBeTruthy();
    expect(inside.get('sign-out')).toBeNull();
    TestBed.resetTestingModule();
    expect((await render(visitor, demo)).get('sign-in')).toBeNull();
  });
});
