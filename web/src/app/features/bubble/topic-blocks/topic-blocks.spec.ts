import { TestBed } from '@angular/core/testing';
import { TopicBlocks } from './topic-blocks';

describe('TopicBlocks', () => {
  it('shows the topic read too much, then the one read too little', () => {
    const fixture = TestBed.createComponent(TopicBlocks);
    fixture.componentRef.setInput('gap', {
      over: { key: 'tech', read_share: 0.26, available_share: 0.07, readings: 10 },
      under: { key: 'sport', read_share: 0, available_share: 0.08, readings: 0 },
    });
    fixture.componentRef.setInput('label', (key: string) => key.toUpperCase());
    fixture.detectChanges();
    const topics = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('[data-testid="topic"]'),
    );
    expect(topics.map((t) => t.dataset['category'])).toEqual(['tech', 'sport']);
    expect(topics.map((t) => t.querySelector('.figure')?.textContent)).toEqual(['26 %', '0 %']);
    expect(topics[1].querySelector('h3')?.textContent).toBe('SPORT in your reading');
  });
});
