import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { FeedHealth } from '../../core/api/models';
import { CATEGORIES, feedHealth, signedIn } from '../../testing';
import { SourcesPage } from './sources.page';

describe('SourcesPage', () => {
  let http: HttpTestingController;

  function render(feeds: FeedHealth[], category: string | null = null, isOwner = true) {
    TestBed.configureTestingModule({
      imports: [SourcesPage],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        signedIn(isOwner),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(SourcesPage);
    fixture.componentRef.setInput('category', category);
    fixture.detectChanges();
    http.expectOne('/api/categories').flush(CATEGORIES);
    http.expectOne('/api/sources').flush(feeds);
    fixture.detectChanges();
    return fixture;
  }

  const page = (fixture: ReturnType<typeof render>) => fixture.nativeElement as HTMLElement;
  const texts = (fixture: ReturnType<typeof render>, selector: string) =>
    Array.from(page(fixture).querySelectorAll(selector)).map((e) =>
      e.textContent?.replace(/\s+/g, ' ').trim(),
    );

  const feeds = [
    feedHealth({ id: 'f1', name: 'BBC News', categories: ['world'] }),
    feedHealth({ id: 'f2', name: 'Wired', country: 'US', categories: ['tech'] }),
    feedHealth({
      id: 'f3',
      name: 'The Verge',
      country: 'US',
      categories: ['tech'],
      last_error: 'ReadTimeout: ',
    }),
  ];

  it('sums up the outlets and lists those of a category', () => {
    const fixture = render(feeds, 'tech');
    expect(texts(fixture, '[data-testid="title"]')).toEqual(['3 outlets in 2 countries']);
    expect(texts(fixture, '[data-testid="summary"]')[0]).toContain('1 is not answering');
    expect(texts(fixture, '[data-testid="list-title"]')).toEqual(['2 outlets in tech']);
    expect(texts(fixture, '[data-testid="outlet"] h3')).toEqual(['The Verge', 'Wired']);
    expect(texts(fixture, '[data-testid="failing-feed"] h3')).toEqual(['The Verge']);
    expect(texts(fixture, '[data-testid="spread"]')).toEqual([
      'All your outlets are in the US and the UK',
    ]);
  });

  it('lets only the owner add a feed, and tells the others why', () => {
    const owner = page(render(feeds));
    expect(owner.querySelector('app-feed-form')).toBeTruthy();
    expect(owner.querySelector('[data-testid="shared-list"]')).toBeNull();
    TestBed.resetTestingModule();
    const other = page(render(feeds, null, false));
    expect(other.querySelector('app-feed-form')).toBeNull();
    expect(other.querySelector('[data-testid="shared-list"]')?.textContent).toContain(
      'Only the first account',
    );
  });

  it('lists the first category by default, and an empty one when asked', () => {
    expect(texts(render(feeds), '[data-testid="outlet"] h3')).toEqual(['BBC News']);
    TestBed.resetTestingModule();
    const empty = render(feeds, 'music');
    expect(texts(empty, '[data-testid="list-title"]')).toEqual(['0 outlets in music']);
    expect(page(empty).textContent).toContain('No outlet yet');
  });

  it('keeps a deactivated outlet in the list shown, without counting it', () => {
    const fixture = render(feeds);
    page(fixture).querySelector<HTMLButtonElement>('[data-testid="toggle-active"]')!.click();
    http.expectOne('/api/feeds/f1').flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();
    http.expectOne('/api/sources').flush([{ ...feeds[0], active: false }, feeds[1], feeds[2]]);
    fixture.detectChanges();
    expect(texts(fixture, '[data-testid="title"]')).toEqual(['2 outlets in 1 country']);
    expect(texts(fixture, '[data-testid="outlet"] h3')).toEqual(['BBC News']);
    expect(texts(fixture, '[data-testid="toggle-active"]')).toEqual(['Reactivate']);
  });

  it('shows an error when the API does not answer', () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(SourcesPage);
    fixture.detectChanges();
    TestBed.inject(HttpTestingController)
      .expectOne('/api/sources')
      .flush('down', { status: 502, statusText: 'Bad Gateway' });
    fixture.detectChanges();
    expect(page(fixture).querySelector('[data-testid="error"]')).toBeTruthy();
  });
});
