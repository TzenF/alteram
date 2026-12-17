import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CATEGORIES, bubble } from '../../testing';
import { BubblePage } from './bubble.page';

describe('BubblePage', () => {
  let http: HttpTestingController;

  function render(days: string | null = null) {
    TestBed.configureTestingModule({
      imports: [BubblePage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(BubblePage);
    fixture.componentRef.setInput('days', days);
    fixture.detectChanges();
    http.expectOne('/api/categories').flush(CATEGORIES);
    return fixture;
  }

  const page = (fixture: ReturnType<typeof render>) => fixture.nativeElement as HTMLElement;

  it('shows the diversity, the outlets read, the comparison and the missed stories', () => {
    const fixture = render();
    http.expectOne('/api/bubble?days=7').flush(bubble());
    fixture.detectChanges();
    expect(page(fixture).querySelector('[data-testid="diversity"]')?.textContent).toBe('23');
    expect(page(fixture).querySelector('[data-testid="outlets-read"]')?.textContent).toBe('3');
    const labels = Array.from(
      page(fixture).querySelectorAll('app-share-bars')[0].querySelectorAll('.name'),
    );
    expect(labels.map((l) => l.textContent)).toEqual(['World', 'No category', 'Tech']);
    expect(page(fixture).querySelectorAll('[data-testid="top-outlet"]').length).toBe(2);
    const missed = page(fixture).querySelector('[data-testid="missed-event"]');
    expect(missed?.textContent).toContain('TikTok fined');
    expect(missed?.getAttribute('href')).toBe('/events/e9');
  });

  it('warns while there are few readings, and loads the 30-day period on request', () => {
    const fixture = render('30');
    http.expectOne('/api/bubble?days=30').flush(bubble({ days: 30 }));
    fixture.detectChanges();
    expect(page(fixture).querySelector('[data-testid="few-readings"]')?.textContent).toContain(
      'Only 4 readings',
    );
    const current = Array.from(
      page(fixture).querySelectorAll('[data-testid="period-link"]'),
    ).filter((a) => a.getAttribute('aria-current') === 'page');
    expect(current.map((a) => a.textContent?.trim())).toEqual(['Last 30 days']);
  });

  it('shows a dash when nothing was read', () => {
    const fixture = render();
    http
      .expectOne('/api/bubble?days=7')
      .flush(bubble({ reading_count: 0, outlets_read: 0, diversity: null, top_outlets: [] }));
    fixture.detectChanges();
    expect(page(fixture).querySelector('[data-testid="diversity"]')?.textContent).toBe('–');
  });

  it('shows an error when the API does not answer', () => {
    const fixture = render();
    http.expectOne('/api/bubble?days=7').flush('down', { status: 502, statusText: 'Bad Gateway' });
    fixture.detectChanges();
    expect(page(fixture).querySelector('[data-testid="error"]')).toBeTruthy();
  });
});
