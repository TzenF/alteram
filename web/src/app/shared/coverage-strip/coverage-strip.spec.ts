import { TestBed } from '@angular/core/testing';
import { CoverageStrip } from './coverage-strip';

function render(covered: number, total: number): HTMLElement {
  const fixture = TestBed.createComponent(CoverageStrip);
  fixture.componentRef.setInput('covered', covered);
  fixture.componentRef.setInput('total', total);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('CoverageStrip', () => {
  it('draws one square per followed source, covered ones filled', () => {
    const strip = render(3, 5);
    const squares = strip.querySelectorAll('[data-testid="coverage-square"]');
    expect(squares.length).toBe(5);
    expect(strip.querySelectorAll('.on').length).toBe(3);
    expect(strip.getAttribute('aria-label')).toBe('3 of 5 followed sources covered it');
  });

  it('never draws fewer squares than covering sources', () => {
    expect(render(4, 0).querySelectorAll('.on').length).toBe(4);
  });
});
