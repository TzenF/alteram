import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CATEGORIES } from '../../testing';
import { CategoryPicker } from './category-picker';

describe('CategoryPicker', () => {
  it('ticks the picked categories and keeps the display order when one is added', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(CategoryPicker);
    fixture.componentRef.setInput('picked', ['music']);
    fixture.detectChanges();
    TestBed.inject(HttpTestingController).expectOne('/api/categories').flush(CATEGORIES);
    fixture.detectChanges();
    const boxes = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>(
        '[data-testid="category-checkbox"]',
      ),
    );
    expect(boxes.map((b) => b.checked)).toEqual([false, false, true, false]);
    boxes[1].click();
    expect(fixture.componentInstance.picked()).toEqual(['tech', 'music']);
    boxes[2].click();
    expect(fixture.componentInstance.picked()).toEqual(['tech']);
  });
});
