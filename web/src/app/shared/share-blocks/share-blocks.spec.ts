import { TestBed } from '@angular/core/testing';
import { ShareBlocks } from './share-blocks';

describe('ShareBlocks', () => {
  it('cuts the whole between its parts and marks the main ones', () => {
    const fixture = TestBed.createComponent(ShareBlocks);
    fixture.componentRef.setInput('blocks', [
      { name: 'RFI', figure: '50 %', share: 0.5, main: true },
      { name: 'Other outlets', figure: '50 %', share: 0.5, main: false },
    ]);
    fixture.detectChanges();
    const blocks = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>(
        '[data-testid="share-block"]',
      ),
    );
    expect(blocks.map((b) => b.querySelector('.name')?.textContent)).toEqual([
      'RFI',
      'Other outlets',
    ]);
    expect(blocks.map((b) => b.style.getPropertyValue('--covered'))).toEqual(['0.5', '0.5']);
    expect(blocks.map((b) => b.classList.contains('main'))).toEqual([true, false]);
  });
});
