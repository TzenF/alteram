import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { eventSummary, recommendations, savedArticle, savedEvent } from '../../testing';
import { NOW } from '../demo';
import { DemoApi } from './demo-api';
import { EventDetail, EventFilters, SavedItems } from './models';

describe('DemoApi', () => {
  const takenAt = new Date('2026-12-18T12:00:00Z');
  let api: DemoApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: NOW, useValue: () => takenAt },
        DemoApi,
      ],
    });
    api = TestBed.inject(DemoApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  /** An event with one article, by RFI. */
  const detail: EventDetail = {
    ...eventSummary({ id: 'e1', main_category: 'world' }),
    headlines: [],
    first_sources: [],
    missing_sources: [],
    sources: [
      {
        source_id: 's1',
        name: 'RFI',
        country: 'FR',
        media_type: 'public_broadcaster',
        first_published_at: '2026-12-18T09:00:00Z',
        delay_minutes: 0,
        articles: [
          {
            id: 'a1',
            title: 'Syrie',
            language: 'fr',
            url: 'https://rfi.test/syrie',
            published_at: '2026-12-18T09:00:00Z',
          },
        ],
      },
    ],
  };

  /** Loads the sample reader's items, then returns what is saved. */
  function saved(items: SavedItems = { events: [], articles: [] }, urls = {}): SavedItems {
    let result!: SavedItems;
    api.saved().subscribe((value) => (result = value));
    http.match('demo/saved.json').forEach((r) => r.flush({ items, urls }));
    return result;
  }

  it('signs nobody in, and shows the welcome page of the copy', () => {
    api.me().subscribe((me) => expect(me).toBeNull());
    api.welcome().subscribe();
    http.expectOne('demo/welcome.json').flush({});
  });

  it('filters the events as the API does: one article must match every outlet filter', () => {
    const ids = (filters: EventFilters) => {
      let result: string[] = [];
      api.events(filters).subscribe((events) => (result = events.map((e) => e.id)));
      http
        .match('demo/events.json')
        .forEach((r) =>
          r.flush([
            eventSummary({ id: 'e1', categories: ['tech'] }),
            eventSummary({ id: 'e2', categories: ['world'] }),
          ]),
        );
      http.match('demo/filters.json').forEach((r) =>
        r.flush({
          e1: [
            ['FR', 'fr', 'newspaper'],
            ['GB', 'en', 'online'],
          ],
          e2: [['FR', 'fr', 'online']],
        }),
      );
      return result;
    };
    expect(ids({})).toEqual(['e1', 'e2']);
    expect(ids({ category: 'tech' })).toEqual(['e1']);
    expect(ids({ country: 'FR', media_type: 'online' })).toEqual(['e2']);
    expect(ids({ language: 'de' })).toEqual([]);
  });

  it('opens an article at its own address', () => {
    api.event('e1').subscribe();
    http.expectOne('demo/events/e1.json').flush(detail);
    expect(api.openArticleUrl('a1')).toBe('https://rfi.test/syrie');
    saved({ events: [], articles: [] }, { a2: 'https://bbc.test/2' });
    expect(api.openArticleUrl('a2')).toBe('https://bbc.test/2');
  });

  it('keeps, marks and removes items without a server', () => {
    saved({ events: [savedEvent({ id: 'e9' })], articles: [] });
    api.event('e1').subscribe();
    http.expectOne('demo/events/e1.json').flush(detail);
    api.save('events', 'e1').subscribe();
    api.save('articles', 'a1').subscribe();
    expect(saved().events.map((e) => e.id)).toEqual(['e1', 'e9']);
    expect(saved().articles[0]).toMatchObject({
      id: 'a1',
      source_name: 'RFI',
      event_id: 'e1',
      read_at: null,
    });
    api.markSavedRead('events', 'e9').subscribe();
    expect(saved().events[1].read_at).toBe(takenAt.toISOString());
    api.save('events', 'e9').subscribe();
    expect(saved().events.map((e) => [e.id, e.read_at])).toEqual([
      ['e9', null],
      ['e1', null],
    ]);
    api.removeSaved('articles', 'a1').subscribe();
    expect(saved().articles).toEqual([]);
  });

  it('marks a saved article as read when its link is opened', () => {
    const article = savedArticle({ id: 'a1', read_at: null });
    saved({ events: [], articles: [article] }, { a1: 'https://rfi.test/syrie' });
    const link = document.createElement('a');
    link.setAttribute('href', 'https://rfi.test/syrie');
    link.addEventListener('click', (event) => event.preventDefault());
    document.body.append(link);
    link.click();
    link.remove();
    expect(saved().articles[0].read_at).toBe(takenAt.toISOString());
  });

  it('opens and keeps the articles recommended, read in the files of their stories', () => {
    let count = 0;
    api.recommendations().subscribe((found) => (count = found.other_sides.length));
    http.expectOne('demo/recommendations.json').flush(recommendations());
    http.expectOne('demo/events/e1.json').flush(detail);
    http.expectOne('demo/events/e8.json').flush({ ...detail, id: 'e8', sources: [] });
    expect(count).toBe(0);
    http.expectOne('demo/events/e9.json').flush({ ...detail, id: 'e9', sources: [] });
    expect([count, api.openArticleUrl('a1')]).toEqual([1, 'https://rfi.test/syrie']);
    saved();
    api.save('articles', 'a1').subscribe();
    expect(saved().articles.map((a) => a.id)).toEqual(['a1']);
  });

  it('has recommendations without any story for a reader who reads a bit of everything', () => {
    const next = vi.fn();
    api.recommendations().subscribe(next);
    const nothing = recommendations({ other_sides: [], blind_spots: [] });
    http.expectOne('demo/recommendations.json').flush(nothing);
    expect(next).toHaveBeenCalledWith(nothing);
  });

  it('refuses the changes it has no server for', () => {
    const error = vi.fn();
    api.updateFeed().subscribe({ error });
    api.addFeed().subscribe({ error });
    api.checkFeed().subscribe({ error });
    api.declineTopic().subscribe({ error });
    api.acceptTopic().subscribe({ error });
    expect(error).toHaveBeenCalledTimes(5);
  });
});
