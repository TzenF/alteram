import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { recommendations } from '../../../testing';
import { OtherSides } from './other-sides';

describe('OtherSides', () => {
  it('faces what was read with the article of an outlet never opened', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(OtherSides);
    fixture.componentRef.setInput('sides', recommendations().other_sides);
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    const side = page.querySelector<HTMLElement>('[data-testid="other-side"]')!;
    expect(side.dataset['category']).toBe('world');
    expect(side.querySelector('.read')?.textContent).toContain('Deux casques bleus tués');
    const link = side.querySelector('[data-testid="article-link"]');
    expect(link?.getAttribute('href')).toBe('/api/articles/a7/open');
    expect(link?.textContent).toBe('Israeli forces fire by mistake');
    expect(page.querySelector('h2')?.textContent).toContain('The same story, from an outlet');
  });
});
