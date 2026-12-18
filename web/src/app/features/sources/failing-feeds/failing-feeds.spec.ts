import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { feedHealth } from '../../../testing';
import { FailingFeeds } from './failing-feeds';

describe('FailingFeeds', () => {
  it('names each failing feed, says why and links to its category', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(FailingFeeds);
    fixture.componentRef.setInput('feeds', [
      feedHealth({ name: 'The Hill', categories: ['politics'], last_error: 'ReadTimeout: ' }),
    ]);
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelector('h2')?.textContent?.trim()).toBe('1 feed is not answering');
    const feed = page.querySelector('[data-testid="failing-feed"]');
    expect(feed?.textContent).toContain('The site took too long to answer.');
    expect(feed?.querySelector('a')?.getAttribute('href')).toBe('/sources?category=politics');
  });
});
