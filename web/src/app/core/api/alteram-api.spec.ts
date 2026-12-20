import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AlteramApi } from './alteram-api';

describe('AlteramApi', () => {
  let api: AlteramApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(AlteramApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('asks for the events of the last 48 hours by default', () => {
    api.events().subscribe();
    http.expectOne('/api/events?hours=48').flush([]);
  });

  it('asks for one category only when one is given', () => {
    api.events({ category: 'tech', country: null }).subscribe();
    http.expectOne('/api/events?hours=48&category=tech').flush([]);
    api.events({ country: 'FR', language: 'fr', media_type: 'newspaper' }).subscribe();
    http.expectOne('/api/events?hours=48&country=FR&language=fr&media_type=newspaper').flush([]);
    api.categories().subscribe();
    http.expectOne('/api/categories').flush([]);
  });

  it('loads one event and the sources', () => {
    api.event('e1').subscribe();
    http.expectOne('/api/events/e1').flush({});
    api.sources().subscribe();
    http.expectOne('/api/sources').flush([]);
  });

  it('checks, adds and changes feeds', () => {
    api.checkFeed('https://x.test/rss').subscribe();
    const check = http.expectOne('/api/feeds/check');
    expect(check.request.method).toBe('POST');
    expect(check.request.body).toEqual({ url: 'https://x.test/rss' });
    check.flush({ ok: true, entries: 1, titles: ['a'], error: null });
    api
      .addFeed({
        outlet: 'X',
        url: 'https://x.test/rss',
        country: 'FR',
        language: 'fr',
        media_type: 'online',
        categories: ['tech'],
      })
      .subscribe();
    expect(http.expectOne('/api/feeds').request.method).toBe('POST');
    api.updateFeed('f1', { active: false }).subscribe();
    const patch = http.expectOne('/api/feeds/f1');
    expect([patch.request.method, patch.request.body]).toEqual(['PATCH', { active: false }]);
  });

  it('loads the bubble for a period', () => {
    api.bubble(30).subscribe();
    http.expectOne('/api/bubble?days=30').flush({});
  });

  it('lists, keeps, marks and removes saved items', () => {
    api.saved().subscribe();
    http.expectOne('/api/saved').flush({ events: [], articles: [] });
    api.save('events', 'e1').subscribe();
    expect(http.expectOne('/api/saved/events/e1').request.method).toBe('PUT');
    api.markSavedRead('articles', 'a1').subscribe();
    const patch = http.expectOne('/api/saved/articles/a1');
    expect([patch.request.method, patch.request.body]).toEqual(['PATCH', { read: true }]);
    api.removeSaved('articles', 'a1').subscribe();
    expect(http.expectOne('/api/saved/articles/a1').request.method).toBe('DELETE');
  });

  it('signs up, in and out, and tells who is signed in', () => {
    const account = { name: 'Ada', password: 'a long password' };
    api.signUp(account.name, account.password).subscribe();
    expect(http.expectOne('/api/auth/sign-up').request.body).toEqual(account);
    api.signIn(account.name, account.password).subscribe();
    expect(http.expectOne('/api/auth/sign-in').request.body).toEqual(account);
    api.signOut().subscribe();
    expect(http.expectOne('/api/auth/sign-out').request.method).toBe('POST');
    api.me().subscribe();
    http.expectOne('/api/auth/me').flush(null);
    api.welcome().subscribe();
    http.expectOne('/api/welcome').flush({});
  });

  it('loads the recommendations, declines a topic and accepts it again', () => {
    api.recommendations().subscribe();
    http.expectOne('/api/recommendations').flush({});
    api.declineTopic('film_tv').subscribe();
    api.acceptTopic('film_tv').subscribe();
    const changes = http.match('/api/recommendations/declined/film_tv');
    expect(changes.map((r) => r.request.method)).toEqual(['PUT', 'DELETE']);
  });

  it('builds the link that logs a reading', () => {
    expect(api.openArticleUrl('a1')).toBe('/api/articles/a1/open');
  });
});
