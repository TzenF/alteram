import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CATEGORIES, eventSummary, feedHealth } from '../../testing';
import { EventsPage } from './events.page';

describe('EventsPage', () => {
  let http: HttpTestingController;

  function render(category: string | null = null) {
    TestBed.configureTestingModule({
      imports: [EventsPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(EventsPage);
    fixture.componentRef.setInput('category', category);
    fixture.detectChanges();
    http.expectOne('/api/categories').flush(CATEGORIES);
    return fixture;
  }

  const page = (fixture: ReturnType<typeof render>) => fixture.nativeElement as HTMLElement;

  it('sets the most covered event as the lead and lists the others', () => {
    const fixture = render();
    http.expectOne('/api/events?hours=48').flush([
      eventSummary({ id: 'e1', title: 'Syria', source_count: 3 }),
      eventSummary({
        id: 'e2',
        title: 'PSG',
        source_count: 1,
        countries: ['FR'],
        languages: ['fr'],
      }),
    ]);
    http
      .expectOne('/api/sources')
      .flush([
        feedHealth({ id: 's1' }),
        feedHealth({ id: 's2', last_error: 'HTTPStatusError: 429' }),
        feedHealth({ id: 's3', name: 'Le Monde' }),
        feedHealth({ id: 's4', active: false }),
      ]);
    fixture.detectChanges();
    expect(page(fixture).querySelector('[data-testid="lead"] h1')?.textContent).toContain('Syria');
    expect(page(fixture).querySelectorAll('[data-testid="event-row"]').length).toBe(1);
    expect(page(fixture).querySelector('[data-testid="sources-status"]')?.textContent).toContain(
      '2 outlets, 3 feeds, 1 failing',
    );
    expect(page(fixture).querySelector('.strip-caption')?.textContent).toContain(
      '3 of 5 outlets following this kind of story. 2 did not cover it',
    );
  });

  it('loads the selected category and offers every topic but front pages', () => {
    const fixture = render('music');
    http.expectOne('/api/events?hours=48&category=music').flush([]);
    http.expectOne('/api/sources').flush([]);
    fixture.detectChanges();
    const links = Array.from(page(fixture).querySelectorAll('[data-testid="category-link"]'));
    expect(links.map((a) => a.textContent?.trim())).toEqual(['All', 'World', 'Tech', 'Music']);
    expect(page(fixture).querySelector('.active')?.textContent).toContain('Music');
    expect(page(fixture).querySelector('[data-testid="empty"]')?.textContent).toContain(
      'No Music events',
    );
  });

  it('sends the outlet filters with the category, and says when nothing matches', () => {
    TestBed.configureTestingModule({
      imports: [EventsPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(EventsPage);
    fixture.componentRef.setInput('category', 'tech');
    fixture.componentRef.setInput('country', 'FR');
    fixture.componentRef.setInput('media_type', 'newspaper');
    fixture.detectChanges();
    http.expectOne('/api/categories').flush(CATEGORIES);
    http.expectOne('/api/events?hours=48&category=tech&country=FR&media_type=newspaper').flush([]);
    http.expectOne('/api/sources').flush([feedHealth()]);
    fixture.detectChanges();
    expect(page(fixture).querySelector('[data-testid="empty"]')?.textContent).toContain(
      'match these filters',
    );
    expect(page(fixture).querySelector('[data-testid="clear-filters"]')).toBeTruthy();
  });

  it('says so when there is no event yet', () => {
    const fixture = render();
    http.expectOne('/api/events?hours=48').flush([]);
    http.expectOne('/api/sources').flush([]);
    fixture.detectChanges();
    expect(page(fixture).querySelector('[data-testid="empty"]')).toBeTruthy();
  });

  it('shows an error when the API does not answer', () => {
    const fixture = render();
    expect(page(fixture).querySelector('[data-testid="loading"]')).toBeTruthy();
    http
      .expectOne('/api/events?hours=48')
      .flush('down', { status: 502, statusText: 'Bad Gateway' });
    http.expectOne('/api/sources').flush([]);
    fixture.detectChanges();
    expect(page(fixture).querySelector('[data-testid="error"]')).toBeTruthy();
  });
});
