import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { feedHealth } from '../../testing';
import { EventFilters } from './event-filters';

describe('EventFilters', () => {
  function render(inputs: { country?: string; language?: string; mediaType?: string } = {}) {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(EventFilters);
    fixture.componentRef.setInput('feeds', [
      feedHealth({ id: 'f1', country: 'GB', language: 'en', media_type: 'public_broadcaster' }),
      feedHealth({ id: 'f2', country: 'FR', language: 'fr', media_type: 'newspaper' }),
      feedHealth({ id: 'f3', country: 'FR', language: 'fr', media_type: 'newspaper' }),
      feedHealth({ id: 'f4', country: 'US', language: 'en', media_type: 'online', active: false }),
    ]);
    for (const [name, value] of Object.entries(inputs)) {
      fixture.componentRef.setInput(name, value);
    }
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  const options = (el: HTMLElement, testid: string) =>
    Array.from(el.querySelectorAll(`[data-testid="${testid}"] option`)).map((o) =>
      o.textContent?.trim(),
    );

  it('offers the values of the active feeds, once each, with readable labels', () => {
    const el = render();
    expect(options(el, 'filter-country')).toEqual(['Country', 'FR', 'GB']);
    expect(options(el, 'filter-language')).toEqual(['Language', 'English', 'French']);
    expect(options(el, 'filter-media-type')).toEqual([
      'Media type',
      'newspaper',
      'public broadcaster',
    ]);
    expect(el.querySelector('[data-testid="clear-filters"]')).toBeNull();
  });

  it('puts the picked value in the URL, keeping the other parameters', () => {
    const el = render();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const select = el.querySelector<HTMLSelectElement>('[data-testid="filter-country"]')!;
    select.value = 'FR';
    select.dispatchEvent(new Event('change'));
    expect(navigate).toHaveBeenCalledWith([], {
      queryParams: { country: 'FR' },
      queryParamsHandling: 'merge',
    });
  });

  it('shows the current filters and clears them all at once', () => {
    const el = render({ country: 'FR', language: 'fr' });
    expect(el.querySelector<HTMLSelectElement>('[data-testid="filter-country"]')?.value).toBe('FR');
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    el.querySelector<HTMLButtonElement>('[data-testid="clear-filters"]')!.click();
    expect(navigate).toHaveBeenCalledWith([], {
      queryParams: { country: null, language: null, media_type: null },
      queryParamsHandling: 'merge',
    });
  });
});
