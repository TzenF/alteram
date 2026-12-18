import { TestBed } from '@angular/core/testing';
import { OutletCut } from './outlet-cut';

describe('OutletCut', () => {
  function render(opened: string[], notOpened: string[]) {
    const fixture = TestBed.createComponent(OutletCut);
    fixture.componentRef.setInput('opened', opened);
    fixture.componentRef.setInput('notOpened', notOpened);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  const names = (page: HTMLElement, testid: string) =>
    Array.from(page.querySelectorAll(`[data-testid="${testid}"]`)).map((li) => li.textContent);

  it('cuts the block at the share of outlets opened and names both sides', () => {
    const page = render(['RFI', 'Libération', 'The Guardian'], ['BBC News', 'Wired']);
    const cut = page.querySelector<HTMLElement>('[data-testid="cut"]');
    expect(cut?.style.getPropertyValue('--covered')).toBe('0.6');
    expect(names(page, 'opened')).toEqual(['RFI', 'Libération', 'The Guardian']);
    expect(names(page, 'not-opened')).toEqual(['BBC News', 'Wired']);
  });

  it('has no missing side when every outlet was opened', () => {
    expect(render(['RFI'], []).querySelector('.missing')).toBeNull();
  });
});
