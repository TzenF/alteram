import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { SourceCoverage } from '../../../core/api/models';
import { eventDetail } from '../../../testing';
import { OutletHeadline } from './outlet-headline';

describe('OutletHeadline', () => {
  function render(source: SourceCoverage): HTMLElement {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(OutletHeadline);
    fixture.componentRef.setInput('source', source);
    fixture.componentRef.setInput('firstSources', ['Al Jazeera']);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  const rfi = eventDetail().sources[1];

  it('shows the first headline, who published it and when, with a link that logs the reading', () => {
    const el = render(rfi);
    const link = el.querySelector('[data-testid="article-link"]');
    expect(link?.textContent).toBe('Deux casques bleus tués');
    expect(link?.getAttribute('href')).toBe('/api/articles/a2/open');
    expect(el.querySelector('[data-testid="byline"]')?.textContent).toBe('RFI, France, +1 h 20');
    expect(el.querySelector('[data-testid="more-articles"]')).toBeNull();
  });

  it("keeps the outlet's other articles behind a count", () => {
    const el = render({
      ...rfi,
      articles: [rfi.articles[0], { ...rfi.articles[0], id: 'a3', title: 'Le point' }],
    });
    expect(el.querySelector('[data-testid="more-articles"]')?.textContent?.trim()).toBe(
      '1 more article',
    );
    expect(el.querySelector('details [data-testid="article-link"]')?.getAttribute('href')).toBe(
      '/api/articles/a3/open',
    );
    const saves = Array.from(el.querySelectorAll('[data-testid="save"]'));
    expect(saves.map((b) => b.getAttribute('aria-label'))).toEqual([
      'Read later: Deux casques bleus tués',
      'Read later: Le point',
    ]);
  });
});
