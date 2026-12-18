import { TestBed } from '@angular/core/testing';
import { CountryTiles } from './country-tiles';

describe('CountryTiles', () => {
  it('shows the count, the outlets and the true share of each country', () => {
    const fixture = TestBed.createComponent(CountryTiles);
    fixture.componentRef.setInput('places', [
      { name: 'UK', covered: 2, expected: 2, share: 1, outlets: ['BBC News', 'Sky News'] },
      { name: 'France', covered: 0, expected: 4, share: 0, outlets: [] },
    ]);
    fixture.detectChanges();
    const tiles = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('[data-testid="place"]'),
    );
    const text = (el: Element | null) => el?.textContent?.replace(/\s+/g, ' ').trim();
    expect(tiles.map((t) => text(t.querySelector('h3')))).toEqual(['UK', 'France']);
    expect(tiles.map((t) => text(t.querySelector('.figure')))).toEqual(['2 of 2', '0 of 4']);
    expect(tiles.map((t) => text(t.querySelector('.outlets')))).toEqual([
      'BBC News, Sky News',
      'No outlet',
    ]);
    expect(tiles.map((t) => t.style.getPropertyValue('--covered'))).toEqual(['1', '0']);
    expect(tiles.map((t) => t.classList.contains('all'))).toEqual([true, false]);
  });
});
