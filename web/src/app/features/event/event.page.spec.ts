import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CATEGORIES, eventDetail } from '../../testing';
import { EventPage } from './event.page';

describe('EventPage', () => {
  let http: HttpTestingController;

  function render(id = 'e1') {
    TestBed.configureTestingModule({
      imports: [EventPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(EventPage);
    fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
    http.expectOne('/api/categories').flush(CATEGORIES);
    return fixture;
  }

  it('lists who covered the event, in order, with their delay and reading links', () => {
    const fixture = render();
    http.expectOne('/api/events/e1').flush(eventDetail());
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    const covered = Array.from(page.querySelectorAll('[data-testid="covered-source"]'));
    expect(covered.map((li) => li.querySelector('.name')?.textContent)).toEqual([
      'Al Jazeera',
      'RFI',
    ]);
    expect(covered.map((li) => li.querySelector('.delay')?.textContent)).toEqual([
      'first',
      '+1 h 20',
    ]);
    expect(page.querySelector('[data-testid="article-link"]')?.getAttribute('href')).toBe(
      '/api/articles/a1/open',
    );
  });

  it('lists the followed sources with no article, flagging failing feeds', () => {
    const fixture = render();
    http.expectOne('/api/events/e1').flush(eventDetail());
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelectorAll('[data-testid="missing-source"]').length).toBe(2);
    expect(page.querySelectorAll('[data-testid="feed-failing"]').length).toBe(1);
    expect(page.querySelector('app-coverage-strip')?.getAttribute('aria-label')).toBe(
      '2 of 4 followed sources covered it',
    );
  });

  it("shows the event's categories as links to their lists", () => {
    const fixture = render();
    http.expectOne('/api/events/e1').flush(eventDetail({ categories: ['tech', 'music'] }));
    fixture.detectChanges();
    const links = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('[data-testid="event-category"]'),
    );
    expect(links.map((a) => a.textContent?.trim())).toEqual(['Tech', 'Music']);
    expect(links[0].getAttribute('href')).toBe('/?category=tech');
  });

  it('shows an error for an unknown event', () => {
    const fixture = render('nope');
    http
      .expectOne('/api/events/nope')
      .flush({ detail: 'Event not found' }, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('[data-testid="error"]'),
    ).toBeTruthy();
  });
});
