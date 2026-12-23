import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CATEGORIES, closeOutlet, eventDetail, eventSummary, feedHealth } from '../../testing';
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

  const text = (el: HTMLElement, testid: string) =>
    el.querySelector(`[data-testid="${testid}"]`)?.textContent?.trim();

  const page = (fixture: ReturnType<typeof render>) => fixture.nativeElement as HTMLElement;

  it('sets the most covered event as the lead and names the outlets that had nothing', () => {
    const fixture = render();
    http
      .expectOne('/api/events?hours=48')
      .flush([
        eventSummary({ id: 'e1', title: 'Syria', source_count: 3, main_category: 'tech' }),
        eventSummary({ id: 'e2', title: 'PSG', source_count: 1, countries: ['FR'] }),
      ]);
    http.expectOne('/api/sources').flush([feedHealth()]);
    fixture.detectChanges();
    const lead = page(fixture).querySelector<HTMLElement>('[data-testid="lead"]')!;
    expect(lead.querySelector('h1')?.textContent).toContain('Syria');
    expect(lead.dataset['category']).toBe('tech');
    expect(lead.textContent?.replace(/\s+/g, ' ')).toContain(
      '3 of your 5 outlets ran it, in 3 countries.',
    );
    http
      .expectOne('/api/events/e1')
      .flush(eventDetail({ missing_sources: [...eventDetail().missing_sources, closeOutlet()] }));
    fixture.detectChanges();
    expect(lead.textContent).toContain('Al Jazeera was first in your feeds.');
    expect(text(lead, 'lead-close')).toBe('1 ran a close story.');
    const missing = lead.querySelector('[data-testid="lead-missing"]');
    expect(missing?.querySelector('h2')?.textContent).toContain('2 had nothing in their feed');
    expect(Array.from(missing!.querySelectorAll('li')).map((li) => li.textContent)).toEqual([
      'Le Monde',
      'The Independent (feed failing)',
    ]);
  });

  it('shows six large tiles after the lead, then the smaller stories', () => {
    const fixture = render();
    http
      .expectOne('/api/events?hours=48')
      .flush(Array.from({ length: 9 }, (_, i) => eventSummary({ id: `e${i}` })));
    http.expectOne('/api/sources').flush([]);
    fixture.detectChanges();
    expect(page(fixture).querySelectorAll('[data-testid="coverage-tile"]').length).toBe(6);
    expect(page(fixture).querySelectorAll('[data-testid="coverage-story"]').length).toBe(2);
  });

  it('loads the selected category and marks it', () => {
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
