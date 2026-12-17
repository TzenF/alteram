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

  it('loads the bubble for a period', () => {
    api.bubble(30).subscribe();
    http.expectOne('/api/bubble?days=30').flush({});
  });

  it('builds the link that logs a reading', () => {
    expect(api.openArticleUrl('a1')).toBe('/api/articles/a1/open');
  });
});
