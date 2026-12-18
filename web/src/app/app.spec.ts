import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { DEMO } from './core/demo';

describe('App', () => {
  it('shows the masthead and the main navigation', async () => {
    TestBed.configureTestingModule({ imports: [App], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelector('[data-testid="masthead"]')?.textContent).toContain('Alteram');
    const links = Array.from(page.querySelectorAll('nav a')).map((a) => a.textContent?.trim());
    expect(links).toEqual(['Events', 'Read later', 'My bubble', 'Sources']);
    expect(page.querySelector('[data-testid="demo"]')).toBeNull();
  });

  it('says what the online demo is', async () => {
    const takenAt = new Date(2026, 11, 18);
    TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([]), { provide: DEMO, useValue: { takenAt } }],
    });
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const demo = (fixture.nativeElement as HTMLElement).querySelector('[data-testid="demo"]');
    expect(demo?.textContent).toContain('18 December 2026, seen by a made-up reader');
  });
});
