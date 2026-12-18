import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EventSummary } from '../../core/api/models';
import { eventSummary } from '../../testing';
import { CoverageTile } from './coverage-tile';

describe('CoverageTile', () => {
  function render(event: Partial<EventSummary>): HTMLElement {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(CoverageTile);
    fixture.componentRef.setInput('event', eventSummary(event));
    fixture.detectChanges();
    return (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(
      '[data-testid="coverage-tile"]',
    )!;
  }

  it('is cut at the true coverage, in the colour of the main category', () => {
    const tile = render({ source_count: 3, expected_count: 5, main_category: 'tech' });
    expect(tile.querySelector('[data-testid="tile-link"]')?.getAttribute('href')).toBe(
      '/events/e1',
    );
    expect(tile.style.getPropertyValue('--covered')).toBe('0.6');
    expect(tile.dataset['category']).toBe('tech');
    expect(tile.textContent).toContain('3 of 5 outlets');
    expect(tile.querySelector('[data-testid="tile-missing"]')?.textContent).toContain(
      '2 had nothing',
    );
  });

  it('has no absent part when every outlet covered it, and a neutral colour without category', () => {
    const tile = render({ source_count: 5, expected_count: 5, main_category: null });
    expect(tile.querySelector('[data-testid="tile-missing"]')).toBeNull();
    expect(tile.dataset['category']).toBe('none');
  });

  it('turns the covered part into a band when less than half covered it', () => {
    expect(render({ source_count: 2, expected_count: 5 }).classList).toContain('low');
  });
});
