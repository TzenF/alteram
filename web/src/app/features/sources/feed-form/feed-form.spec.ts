import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CATEGORIES, feedHealth } from '../../../testing';
import { FeedForm } from './feed-form';

describe('FeedForm', () => {
  let http: HttpTestingController;

  function render() {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(FeedForm);
    fixture.componentRef.setInput('feeds', [
      feedHealth({ name: 'Le Monde', country: 'FR', media_type: 'newspaper' }),
    ]);
    fixture.detectChanges();
    return fixture;
  }

  const el = (fixture: ReturnType<typeof render>) => fixture.nativeElement as HTMLElement;

  function type(fixture: ReturnType<typeof render>, testid: string, value: string): void {
    const input = el(fixture).querySelector<HTMLInputElement>(`[data-testid="${testid}"]`)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  /** Tries the address typed, so that the rest of the form opens. */
  function checkFeed(fixture: ReturnType<typeof render>): void {
    el(fixture).querySelector<HTMLButtonElement>('[data-testid="check-feed"]')!.click();
    http
      .expectOne('/api/feeds/check')
      .flush({ ok: true, entries: 15, titles: ['Sony'], error: null });
    fixture.detectChanges();
    http.expectOne('/api/categories').flush(CATEGORIES);
    fixture.detectChanges();
  }

  it('tries the address before asking for anything else, also with the Enter key', () => {
    const fixture = render();
    type(fixture, 'feed-url', 'https://numerama.test/rss');
    expect(el(fixture).querySelector('[data-testid="feed-outlet"]')).toBeNull();
    el(fixture).querySelector('form')!.dispatchEvent(new Event('submit'));
    http.expectOne('/api/feeds/check').flush({ ok: true, entries: 1, titles: [], error: null });
    fixture.detectChanges();
    expect(el(fixture).querySelector('[data-testid="feed-outlet"]')).toBeTruthy();
  });

  it('checks a feed and shows how many articles it has, or why it fails', () => {
    const fixture = render();
    type(fixture, 'feed-url', 'https://numerama.test/rss');
    el(fixture).querySelector<HTMLButtonElement>('[data-testid="check-feed"]')!.click();
    http
      .expectOne('/api/feeds/check')
      .flush({ ok: true, entries: 15, titles: ['Sony'], error: null });
    fixture.detectChanges();
    expect(el(fixture).querySelector('[data-testid="check-result"]')?.textContent).toContain(
      '15 articles',
    );
    el(fixture).querySelector<HTMLButtonElement>('[data-testid="check-feed"]')!.click();
    http
      .expectOne('/api/feeds/check')
      .flush({ ok: false, entries: 0, titles: [], error: 'ReadTimeout: ' });
    fixture.detectChanges();
    expect(el(fixture).querySelector('[data-testid="check-result"]')?.textContent).toContain(
      'took too long to answer',
    );
  });

  it('fills a known outlet, adds the feed and says it was added', () => {
    const fixture = render();
    const added = vi.fn();
    fixture.componentInstance.added.subscribe(added);
    type(fixture, 'feed-url', 'https://lemonde.test/pixels');
    checkFeed(fixture);
    const submit = el(fixture).querySelector<HTMLButtonElement>('[data-testid="add-feed"]')!;
    expect(submit.disabled).toBe(true);
    type(fixture, 'feed-outlet', 'Le Monde');
    expect(el(fixture).querySelector<HTMLInputElement>('[data-testid="feed-country"]')?.value).toBe(
      'FR',
    );
    el(fixture).querySelectorAll<HTMLInputElement>('[data-testid="category-checkbox"]')[1].click();
    fixture.detectChanges();
    expect(submit.disabled).toBe(false);
    submit.click();
    const request = http.expectOne('/api/feeds');
    expect(request.request.body).toEqual({
      outlet: 'Le Monde',
      url: 'https://lemonde.test/pixels',
      country: 'FR',
      language: 'en',
      media_type: 'newspaper',
      categories: ['tech'],
    });
    request.flush({ id: 'f9' }, { status: 201, statusText: 'Created' });
    expect(added).toHaveBeenCalled();
  });

  it('shows why the API refused a feed', () => {
    const fixture = render();
    type(fixture, 'feed-url', 'https://lemonde.test/rss');
    checkFeed(fixture);
    type(fixture, 'feed-outlet', 'Le Monde');
    el(fixture).querySelectorAll<HTMLInputElement>('[data-testid="category-checkbox"]')[0].click();
    fixture.detectChanges();
    el(fixture).querySelector<HTMLButtonElement>('[data-testid="add-feed"]')!.click();
    http
      .expectOne('/api/feeds')
      .flush({ detail: 'This feed is already followed' }, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();
    expect(el(fixture).querySelector('[data-testid="form-error"]')?.textContent).toContain(
      'already followed',
    );
  });
});
