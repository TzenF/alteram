import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { savedArticle, savedEvent } from '../testing';
import { Saved } from './saved';

describe('Saved', () => {
  let http: HttpTestingController;
  let saved: Saved;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    saved = TestBed.inject(Saved);
  });

  afterEach(() => http.verify());

  it('knows what is still to read, and not what was read', () => {
    const read = savedArticle({ read_at: '2026-12-18T08:00:00Z' });
    http.expectOne('/api/saved').flush({ events: [savedEvent()], articles: [read] });
    expect(saved.isToRead('events', 'e1')).toBe(true);
    expect(saved.isToRead('articles', 'a2')).toBe(false);
  });

  it('loads the list again after a change', () => {
    http.expectOne('/api/saved').flush({ events: [], articles: [] });
    saved.save('events', 'e1').subscribe();
    http.expectOne('/api/saved/events/e1').flush(null);
    http.expectOne('/api/saved').flush({ events: [savedEvent()], articles: [] });
    expect(saved.isToRead('events', 'e1')).toBe(true);
  });

  it('refreshes when the reader comes back to the tab, and keeps the list if that fails', () => {
    http.expectOne('/api/saved').flush({ events: [savedEvent()], articles: [] });
    window.dispatchEvent(new Event('focus'));
    http.expectOne('/api/saved').flush(null, { status: 500, statusText: 'Error' });
    expect(saved.state()).toBe('ready');
    expect(saved.isToRead('events', 'e1')).toBe(true);
  });
});
