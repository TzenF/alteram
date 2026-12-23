import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { DEMO } from '../../core/demo';
import { CATEGORIES, bubble, eventSummary, recommendations, share } from '../../testing';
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

  const text = (fixture: ReturnType<typeof render>, testid: string) =>
    page(fixture)
      .querySelector(`[data-testid="${testid}"]`)
      ?.textContent?.replace(/\s+/g, ' ')
      .trim();

  it('cuts the followed outlets between those opened and the others', () => {
    const fixture = render();
    http.expectOne('/api/bubble?days=7').flush(bubble());
    fixture.detectChanges();
    expect(text(fixture, 'title')).toBe('You opened 3 of your 5 outlets');
    const cut = page(fixture).querySelector<HTMLElement>('[data-testid="cut"]')!;
    expect(cut.style.getPropertyValue('--covered')).toBe('0.6');
    const names = (testid: string) =>
      Array.from(cut.querySelectorAll(`[data-testid="${testid}"]`)).map((li) => li.textContent);
    expect(names('opened')).toEqual(['RFI', 'Libération', 'The Guardian']);
    expect(names('not-opened')).toEqual(['BBC News', 'Wired']);
    expect(text(fixture, 'variety')).toBe('3');
    expect(text(fixture, 'variety-reason')).toBe('You opened 3 and read them about equally.');
    expect(text(fixture, 'concentration')).toBe('Two outlets make up 75 % of your reading');
    const missed = page(fixture).querySelector('[data-testid="coverage-tile"]');
    expect(missed?.textContent).toContain('TikTok fined');
  });

  it('says how few outlets the reading amounts to when some are read far more', () => {
    const fixture = render();
    http.expectOne('/api/bubble?days=7').flush(bubble({ equal_outlets: 1.4 }));
    fixture.detectChanges();
    expect(text(fixture, 'variety')).toBe('1');
    expect(text(fixture, 'variety-reason')).toBe(
      'You opened 3, some far more than others: that is as varied as reading a single one.',
    );
  });

  it('says that the readings are made up in the online demo only', () => {
    const fixture = render();
    http.expectOne('/api/bubble?days=7').flush(bubble());
    fixture.detectChanges();
    expect(text(fixture, 'sample-reader')).toBeUndefined();
    TestBed.resetTestingModule();
    TestBed.overrideProvider(DEMO, { useValue: { takenAt: new Date() } });
    const demo = render();
    http.expectOne('/api/bubble?days=7').flush(bubble());
    demo.detectChanges();
    expect(text(demo, 'sample-reader')).toContain('These readings are made up');
  });

  it('says which topics are read too much and too little', () => {
    const fixture = render();
    const categories = [
      share('tech', 0.6, 0.1),
      share('world', 0.4, 0.4),
      share('music', 0, 0.5, 0, true),
    ];
    http.expectOne('/api/bubble?days=7').flush(bubble({ reading_count: 40, categories }));
    fixture.detectChanges();
    expect(text(fixture, 'gap-title')).toBe('You read a lot of tech, and no music');
    expect(text(fixture, 'few-readings')).toBeUndefined();
  });

  it('warns while there are few readings, and loads the 30-day period on request', () => {
    const fixture = render('30');
    http.expectOne('/api/bubble?days=30').flush(bubble({ days: 30 }));
    fixture.detectChanges();
    expect(text(fixture, 'reading-count')).toBe('4 articles read in 30 days.');
    expect(text(fixture, 'few-readings')).toContain('Too few to mean much');
    expect(text(fixture, 'gap-title')).toBe('What you read, against what is published');
    const current = Array.from(
      page(fixture).querySelectorAll('[data-testid="period-link"]'),
    ).filter((a) => a.getAttribute('aria-current') === 'page');
    expect(current.map((a) => a.textContent?.trim())).toEqual(['Last 30 days']);
  });

  it('leaves out what cannot be measured when nothing was read', () => {
    const fixture = render();
    http
      .expectOne('/api/bubble?days=7')
      .flush(bubble({ reading_count: 0, opened: [], equal_outlets: null, top_outlets: [] }));
    fixture.detectChanges();
    expect(text(fixture, 'title')).toBe('You opened 0 of your 2 outlets');
    for (const testid of ['variety', 'concentration', 'gap-title']) {
      expect(text(fixture, testid)).toBeUndefined();
    }
  });

  it('suggests a way out before the stories missed, without repeating one', () => {
    const fixture = render();
    const missed = [eventSummary({ id: 'e9' }), eventSummary({ id: 'e10' })];
    http.expectOne('/api/bubble?days=7').flush(bubble({ missed }));
    fixture.detectChanges();
    const tiles = () => page(fixture).querySelectorAll('[data-testid="coverage-tile"]').length;
    expect([tiles(), text(fixture, 'other-side')]).toEqual([2, undefined]);
    http.expectOne('/api/recommendations').flush(recommendations());
    fixture.detectChanges();
    expect(tiles()).toBe(1);
    expect(text(fixture, 'other-side')).toContain('Fox News');
    page(fixture).querySelector<HTMLElement>('[data-testid="decline"]')!.click();
    http.expectOne('/api/recommendations/declined/music').flush(null);
    const left = recommendations({ blind_spots: [], declined: ['music'] });
    http.expectOne('/api/recommendations').flush(left);
    fixture.detectChanges();
    expect(tiles()).toBe(2);
    expect(text(fixture, 'declined')).toContain('You said no to music.');
  });

  it('keeps the rest of the page when the suggestions fail', () => {
    const fixture = render();
    http.expectOne('/api/bubble?days=7').flush(bubble());
    const down = { status: 502, statusText: 'Bad Gateway' };
    http.expectOne('/api/recommendations').flush('down', down);
    fixture.detectChanges();
    expect(text(fixture, 'recommendations-error')).toBe('The suggestions could not be loaded.');
    expect(text(fixture, 'title')).toBe('You opened 3 of your 5 outlets');
  });

  it('shows an error when the API does not answer', () => {
    const fixture = render();
    http.expectOne('/api/bubble?days=7').flush('down', { status: 502, statusText: 'Bad Gateway' });
    fixture.detectChanges();
    expect(page(fixture).querySelector('[data-testid="error"]')).toBeTruthy();
  });
});
