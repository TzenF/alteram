import { TestBed } from '@angular/core/testing';
import { OutletBlocks } from './outlet-blocks';

describe('OutletBlocks', () => {
  it('cuts the reading between the named outlets and the others', () => {
    const fixture = TestBed.createComponent(OutletBlocks);
    fixture.componentRef.setInput('concentration', {
      title: '',
      counted: 1,
      outlets: [
        { name: 'RFI', readings: 5, share: 0.5 },
        { name: 'Wired', readings: 1, share: 0.1 },
      ],
      others: { name: '3 other outlets', readings: 4, share: 0.4 },
    });
    fixture.detectChanges();
    const blocks = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>(
        '[data-testid="outlet-block"]',
      ),
    );
    expect(blocks.map((b) => b.querySelector('.name')?.textContent)).toEqual([
      'RFI',
      'Wired',
      '3 other outlets',
    ]);
    expect(blocks.map((b) => b.style.getPropertyValue('--covered'))).toEqual(['0.5', '0.1', '0.4']);
    expect(blocks.map((b) => b.classList.contains('main'))).toEqual([true, false, false]);
  });
});
