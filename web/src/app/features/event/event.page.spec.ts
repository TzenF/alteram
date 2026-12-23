import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { EventDetail } from '../../core/api/models';
import { DEMO } from '../../core/demo';
import { CATEGORIES, closeOutlet, eventDetail } from '../../testing';
import { EventPage } from './event.page';

describe('EventPage', () => {
  let http: HttpTestingController;

  function render(id = 'e1', demo = false) {
    TestBed.configureTestingModule({
      imports: [EventPage],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: DEMO, useValue: demo ? { takenAt: new Date() } : null },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(EventPage);
    fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
    http.expectOne('/api/categories').flush(CATEGORIES);
    return fixture;
  }

  const open = (changes: Partial<EventDetail> = {}, demo = false) => {
    const fixture = render('e1', demo);
    http.expectOne('/api/events/e1').flush(eventDetail(changes));
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  const texts = (page: HTMLElement, testid: string) =>
    Array.from(page.querySelectorAll(`[data-testid="${testid}"]`)).map((el) =>
      el.textContent?.replace(/\s+/g, ' ').trim(),
    );

  it('says why headlines are left out, in the demo only', () => {
    expect(texts(open({ headlines: ['a1'] }), 'demo-note')).toEqual([]);
    TestBed.resetTestingModule();
    expect(texts(open({ headlines: ['a1'] }, true), 'demo-note')).toHaveLength(1);
  });

  it('names the tab after the headline, and says the language of each title', () => {
    const page = open({ title: 'Deux casques bleus tués', title_language: 'fr' });
    expect(TestBed.inject(Title).getTitle()).toBe('Deux casques bleus tués – Alteram');
    expect(page.querySelector('h1')?.getAttribute('lang')).toBe('fr');
    const links = Array.from(page.querySelectorAll('[data-testid="article-link"]'));
    expect(links.map((a) => a.getAttribute('lang'))).toEqual(['en', 'fr']);
  });

  it('cuts the event at its true coverage and names who had nothing', () => {
    const page = open({ source_count: 3, expected_count: 5, main_category: 'tech' });
    const cut = page.querySelector<HTMLElement>('[data-testid="cut"]')!;
    expect(cut.style.getPropertyValue('--covered')).toBe('0.6');
    expect(cut.dataset['category']).toBe('tech');
    expect(texts(page, 'summary')).toEqual([
      '3 of your 5 outlets ran it, in 3 countries. Al Jazeera was first in your feeds.',
    ]);
    expect(texts(page, 'missing-source')).toEqual(['Le Monde', 'The Independent (feed failing)']);
  });

  it('does not call silent an outlet that ran a close story, and links to it', () => {
    const page = open({ missing_sources: [...eventDetail().missing_sources, closeOutlet('NPR')] });
    expect(texts(page, 'missing-title')).toEqual(['2 had nothing in their feed']);
    expect(texts(page, 'close-title')).toEqual(['1 ran a close story']);
    expect(texts(page, 'close-story')).toEqual(['NPR UN demands an inquiry']);
    expect(page.querySelector('[data-testid="close-story"] a')?.getAttribute('href')).toBe(
      '/events/e7',
    );
  });

  it('names nobody as first when it cannot be known', () => {
    const page = open({ first_sources: [] });
    expect(texts(page, 'summary')[0]).not.toContain('first');
    expect(texts(page, 'byline')).toEqual(['Al Jazeera, Qatar', 'RFI, France']);
  });

  it('sets the contrasting headlines large, in the order picked, and lists the others', () => {
    const page = open({ headlines: ['a2'] });
    expect(texts(page.querySelector('.contrast')!, 'article-link')).toEqual([
      'Deux casques bleus tués',
    ]);
    expect(texts(page.querySelector('.others')!, 'byline')).toEqual(['Al Jazeera, Qatar, first']);
  });

  it('counts the coverage of each country', () => {
    const page = open();
    expect(texts(page, 'countries-title')).toEqual(['Country by country']);
    expect(texts(page, 'place').length).toBe(3);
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
