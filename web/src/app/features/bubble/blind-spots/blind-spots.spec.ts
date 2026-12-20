import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Recommendations } from '../../../core/api/models';
import { DEMO } from '../../../core/demo';
import { CATEGORIES, recommendations } from '../../../testing';
import { BlindSpots } from './blind-spots';

describe('BlindSpots', () => {
  function render(overrides: Partial<Recommendations> = {}, demo = false) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: DEMO, useValue: demo ? { takenAt: new Date() } : null },
      ],
    });
    const fixture = TestBed.createComponent(BlindSpots);
    const changed = vi.fn();
    fixture.componentInstance.changed.subscribe(changed);
    fixture.componentRef.setInput('recommendations', recommendations(overrides));
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/categories').flush(CATEGORIES);
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    const all = (testid: string) =>
      Array.from(page.querySelectorAll<HTMLElement>(`[data-testid="${testid}"]`));
    const text = (testid: string) => all(testid)[0]?.textContent?.replace(/\s+/g, ' ').trim();
    return { fixture, http, changed, all, text };
  }

  it('counts what is hardly read, with stories to start', () => {
    const { all, text } = render();
    expect(text('blind-spots-title')).toBe('What you hardly read');
    const [music, elsewhere] = all('blind-spot');
    expect(music.querySelector('.figure')?.textContent).toBe('1');
    expect(music.querySelector('h3')?.textContent).toBe('music article, instead of about 7');
    expect(music.querySelector('[data-testid="coverage-story"]')?.getAttribute('href')).toBe(
      '/events/e9',
    );
    expect(elsewhere.querySelector('[data-testid="coverage-story"]')?.textContent).toContain(
      'Syria: UN outraged',
    );
    expect(all('decline').length).toBe(1);
  });

  it('stops suggesting a topic, then suggests it again', () => {
    const { fixture, http, changed, all } = render({ declined: ['tech'] });
    all('decline')[0].click();
    expect(changed).not.toHaveBeenCalled();
    http.expectOne({ method: 'PUT', url: '/api/recommendations/declined/music' }).flush(null);
    expect(changed).toHaveBeenCalledTimes(1);
    expect(all('declined')[0].textContent).toContain('You said no to tech.');
    all('accept')[0].click();
    const request = http.expectOne({
      method: 'DELETE',
      url: '/api/recommendations/declined/tech',
    });
    request.flush(null, { status: 502, statusText: 'Bad Gateway' });
    fixture.detectChanges();
    expect(changed).toHaveBeenCalledTimes(1);
    expect(all('error')[0].textContent).toContain('Try again');
  });

  it('says how many readings it takes instead of concluding too early', () => {
    const { all, text } = render({ reading_count: 6, blind_spots: [] });
    expect(text('blind-spots-title')).toBe('Too early to say what you hardly read');
    expect(text('next')).toContain('Alteram can judge France from about 11 articles');
    expect(text('progress')).toBe('6 read in 30 days 5 more before the first answer');
    expect(all('progress')[0].classList).not.toContain('low');
  });

  it('makes a band of the readings when they are too few for their text', () => {
    const { all } = render({ reading_count: 0, blind_spots: [] });
    expect(all('progress')[0].classList).toContain('low');
  });

  it('says so when nothing is avoided', () => {
    const { text } = render({ reading_count: 60, blind_spots: [] });
    expect(text('blind-spots-title')).toBe('Nothing you clearly avoid so far');
    expect(text('progress')).toContain('25 more before the next answer');
  });

  it('cannot decline a topic in the online demo', () => {
    expect(render({}, true).all('decline')).toEqual([]);
  });
});
