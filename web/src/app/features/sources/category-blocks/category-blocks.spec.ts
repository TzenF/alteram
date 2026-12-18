import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CategoryBlocks } from './category-blocks';

describe('CategoryBlocks', () => {
  it('links each category to its outlets and marks the current one', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(CategoryBlocks);
    fixture.componentRef.setInput('categories', [
      { slug: 'tech', label: 'Tech', outlets: 22 },
      { slug: 'world', label: 'World', outlets: 21 },
    ]);
    fixture.componentRef.setInput('current', 'world');
    fixture.detectChanges();
    const blocks = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLAnchorElement>(
        '[data-testid="category-block"]',
      ),
    );
    const text = (block: HTMLElement, part: string) => block.querySelector(part)?.textContent;
    expect(blocks.map((b) => [text(b, '.count'), text(b, '.label')])).toEqual([
      ['22', 'Tech'],
      ['21', 'World'],
    ]);
    expect(blocks[0].getAttribute('href')).toBe('/sources?category=tech');
    expect(blocks.map((b) => b.getAttribute('aria-current'))).toEqual([null, 'true']);
  });
});
