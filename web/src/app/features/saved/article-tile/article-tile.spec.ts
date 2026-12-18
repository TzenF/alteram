import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SavedArticle } from '../../../core/api/models';
import { savedArticle } from '../../../testing';
import { ArticleTile } from './article-tile';

describe('ArticleTile', () => {
  function render(article: Partial<SavedArticle>): HTMLElement {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient()] });
    const fixture = TestBed.createComponent(ArticleTile);
    fixture.componentRef.setInput('article', savedArticle(article));
    fixture.detectChanges();
    return (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(
      '[data-testid="article"]',
    )!;
  }

  it("is cut at its story's coverage, and counts the other outlets", () => {
    const tile = render({ source_count: 3, expected_count: 5, main_category: 'tech' });
    expect(tile.style.getPropertyValue('--covered')).toBe('0.6');
    expect(tile.dataset['category']).toBe('tech');
    const others = tile.querySelector('[data-testid="event-link"]');
    expect(others?.textContent?.trim()).toBe('2 others ran it');
    expect(others?.getAttribute('href')).toBe('/events/e1');
  });

  it('counts no one when the outlet was alone', () => {
    expect(render({ source_count: 1 }).querySelector('[data-testid="event-link"]')).toBeNull();
  });
});
