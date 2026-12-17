import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CATEGORIES } from '../testing';
import { Categories } from './categories';

describe('Categories', () => {
  it('loads the categories once and gives their labels', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const categories = TestBed.inject(Categories);
    expect(categories.label('tech')).toBe('tech');
    TestBed.inject(HttpTestingController).expectOne('/api/categories').flush(CATEGORIES);
    expect(categories.label('tech')).toBe('Tech');
    expect(categories.topics().map((c) => c.slug)).toEqual(['world', 'tech', 'music']);
  });
});
