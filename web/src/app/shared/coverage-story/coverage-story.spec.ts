import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CATEGORIES, eventSummary } from '../../testing';
import { CoverageStory } from './coverage-story';

describe('CoverageStory', () => {
  function render(main_category: string | null): HTMLElement {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(CoverageStory);
    fixture.componentRef.setInput('event', eventSummary({ main_category }));
    fixture.detectChanges();
    TestBed.inject(HttpTestingController).expectOne('/api/categories').flush(CATEGORIES);
    fixture.detectChanges();
    return (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(
      '[data-testid="coverage-story"]',
    )!;
  }

  it('names the category and the coverage in words, under a bar of that length', () => {
    const story = render('tech');
    expect(story.getAttribute('href')).toBe('/events/e1');
    expect(story.style.getPropertyValue('--covered')).toBe('0.6');
    expect(story.querySelector('.meta')?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Tech 3 of 5 outlets',
    );
  });

  it('names no category when only front pages listed it', () => {
    expect(render(null).querySelector('b')).toBeNull();
  });
});
