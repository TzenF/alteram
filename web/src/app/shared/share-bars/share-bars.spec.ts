import { TestBed } from '@angular/core/testing';
import { ShareBars } from './share-bars';

describe('ShareBars', () => {
  it('draws one row per value with both shares, the largest bar filling the width, and the gap', () => {
    const fixture = TestBed.createComponent(ShareBars);
    fixture.componentRef.setInput('shares', [
      { key: 'world', read_share: 0.75, available_share: 0.25, readings: 3 },
      { key: 'tech', read_share: 0.05, available_share: 0.25, readings: 1 },
    ]);
    fixture.componentRef.setInput('label', (key: string) => key.toUpperCase());
    fixture.detectChanges();
    const rows = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>(
        '[data-testid="share-row"]',
      ),
    );
    expect(rows.map((r) => r.querySelector('.name')?.textContent)).toEqual(['WORLD', 'TECH']);
    expect(rows.map((r) => r.querySelector('[data-testid="gap-points"]')?.textContent)).toEqual([
      '+50',
      '−20',
    ]);
    expect(rows[0].querySelector('.bars')?.getAttribute('aria-label')).toBe(
      '75 % of your reading, 25 % of what is published',
    );
    expect(rows[0].querySelector<HTMLElement>('.read')?.style.width).toBe('100%');
    expect(
      parseFloat(rows[1].querySelector<HTMLElement>('.available')?.style.width ?? ''),
    ).toBeCloseTo((0.25 / 0.75) * 100, 3);
  });
});
