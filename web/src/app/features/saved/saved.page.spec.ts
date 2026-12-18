import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SavedItems } from '../../core/api/models';
import { eventSummary, savedArticle, savedEvent } from '../../testing';
import { SavedPage } from './saved.page';

describe('SavedPage', () => {
  let http: HttpTestingController;

  function render(items: Partial<SavedItems>) {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(SavedPage);
    fixture.detectChanges();
    http.expectOne('/api/saved').flush({ events: [], articles: [], ...items });
    fixture.detectChanges();
    return { fixture, page: fixture.nativeElement as HTMLElement };
  }

  const find = (page: Element, testid: string) =>
    page.querySelector<HTMLElement>(`[data-testid="${testid}"]`);

  it('shows the stories and articles to read, apart from those read', () => {
    const { page } = render({
      events: [savedEvent()],
      articles: [
        savedArticle(),
        savedArticle({ id: 'a9', title: 'Déjà lu', read_at: '2026-12-18T08:00:00Z' }),
      ],
    });
    expect(find(page, 'title')?.textContent).toBe('1 story and 1 article to read');
    expect(page.querySelectorAll('[data-testid="coverage-tile"]').length).toBe(1);
    const article = find(page, 'article')!;
    expect(article.textContent).toContain('RFI, France, just now');
    expect(find(article, 'event-link')?.textContent?.trim()).toBe('2 others ran it');
    expect(find(article, 'article-link')?.getAttribute('href')).toBe('/api/articles/a2/open');
    expect(find(article, 'event-link')?.getAttribute('href')).toBe('/events/e1');
    expect(find(page, 'read-item')?.textContent).toContain('Déjà lu');
  });

  it('suggests the most covered stories not kept yet when little is left to read', () => {
    const { fixture, page } = render({ events: [savedEvent()] });
    http
      .expectOne('/api/events?hours=48')
      .flush([eventSummary(), eventSummary({ id: 'e2', title: 'TikTok fined' })]);
    fixture.detectChanges();
    const links = find(page, 'suggestions')!.querySelectorAll('[data-testid="tile-link"]');
    expect(Array.from(links).map((a) => a.textContent)).toEqual(['TikTok fined']);
  });

  it('opens with the last story saved, or with a suggestion when nothing is kept', () => {
    const large = (page: HTMLElement) =>
      Array.from(page.querySelectorAll('app-coverage-tile')).map((e) =>
        e.classList.contains('large'),
      );
    const { fixture, page } = render({ events: [] });
    http
      .expectOne('/api/events?hours=48')
      .flush([eventSummary(), eventSummary({ id: 'e2', title: 'TikTok fined' })]);
    fixture.detectChanges();
    expect(large(page)).toEqual([true, false]);
  });

  it('marks an item as read, then puts it back', () => {
    const { fixture, page } = render({ events: [savedEvent()] });
    find(page, 'mark-read')!.click();
    expect(http.expectOne('/api/saved/events/e1').request.method).toBe('PATCH');
    TestBed.resetTestingModule();
    fixture.destroy();
    const again = render({ events: [savedEvent({ read_at: '2026-12-18T08:00:00Z' })] });
    expect(find(again.page, 'title')?.textContent).toBe('Nothing to read for now');
    find(again.page, 'put-back')!.click();
    expect(http.expectOne('/api/saved/events/e1').request.method).toBe('PUT');
  });

  it('removes an item, and says when a change failed', () => {
    const { fixture, page } = render({ articles: [savedArticle()] });
    find(page, 'remove')!.click();
    const request = http.expectOne('/api/saved/articles/a2');
    expect(request.request.method).toBe('DELETE');
    request.flush(null, { status: 500, statusText: 'Error' });
    fixture.detectChanges();
    expect(find(page, 'failed')).toBeTruthy();
  });
});
