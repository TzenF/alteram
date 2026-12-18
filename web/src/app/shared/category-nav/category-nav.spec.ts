import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CATEGORIES } from '../../testing';
import { CategoryNav } from './category-nav';

describe('CategoryNav', () => {
  function render(selected: string | null): HTMLElement {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(CategoryNav);
    fixture.componentRef.setInput('selected', selected);
    fixture.detectChanges();
    TestBed.inject(HttpTestingController).expectOne('/api/categories').flush(CATEGORIES);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  const links = (nav: HTMLElement) =>
    Array.from(nav.querySelectorAll<HTMLAnchorElement>('[data-testid="category-link"]'));

  it('shows the main topics first, then every topic but front pages on "More"', () => {
    const nav = render(null);
    expect(links(nav).map((a) => a.textContent?.trim())).toEqual(['All', 'World', 'Tech']);
    nav.querySelector<HTMLButtonElement>('[data-testid="more-categories"]')!.click();
    TestBed.tick();
    expect(nav.querySelector('[data-testid="more-categories"]')).toBeNull();
    expect(links(nav).map((a) => a.getAttribute('href'))).toEqual([
      '/',
      '/?category=world',
      '/?category=tech',
      '/?category=music',
    ]);
    expect(links(nav)[0].getAttribute('aria-current')).toBe('page');
  });

  it('shows the selected topic even when it is not a main one', () => {
    const current = links(render('music')).filter((a) => a.classList.contains('active'));
    expect(current.map((a) => a.textContent?.trim())).toEqual(['Music']);
  });

  it('marks the selected category', () => {
    const current = links(render('tech')).filter((a) => a.getAttribute('aria-current') === 'page');
    expect(current.map((a) => a.textContent?.trim())).toEqual(['Tech']);
  });
});
