import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';

describe('App', () => {
  it('shows the masthead and the main navigation', async () => {
    TestBed.configureTestingModule({ imports: [App], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelector('[data-testid="masthead"]')?.textContent).toContain('Alteram');
    const links = Array.from(page.querySelectorAll('nav a')).map((a) => a.textContent?.trim());
    expect(links).toEqual(['Events', 'Read later', 'My bubble', 'Sources']);
  });
});
