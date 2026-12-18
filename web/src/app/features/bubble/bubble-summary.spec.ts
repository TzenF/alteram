import { OutletReading, Share } from '../../core/api/models';
import { bubble } from '../../testing';
import { concentration, topicGap } from './bubble-summary';

describe('concentration', () => {
  const outlet = (name: string, readings: number, share: number): OutletReading => ({
    name,
    readings,
    share,
  });

  it('counts the three main outlets and puts the small ones with the others', () => {
    const top = [
      outlet('A', 20, 0.2),
      outlet('B', 15, 0.15),
      outlet('C', 12, 0.12),
      outlet('D', 10, 0.1),
      outlet('E', 5, 0.05),
    ];
    const summary = concentration(bubble({ reading_count: 100, top_outlets: top }));
    expect(summary?.title).toBe('Three outlets make up 47 % of your reading');
    expect(summary?.outlets.map((o) => o.name)).toEqual(['A', 'B', 'C', 'D']);
    expect(summary?.counted).toBe(3);
    expect(summary?.others).toMatchObject({ name: 'Other outlets', readings: 43 });
    expect(summary?.others?.share).toBeCloseTo(0.43);
  });

  it('says "all" when nothing else was read', () => {
    const summary = concentration(bubble({ reading_count: 2, top_outlets: [outlet('A', 2, 1)] }));
    expect(summary?.title).toBe('One outlet makes up all of your reading');
    expect(summary?.others).toBeNull();
  });

  it('is null without readings', () => {
    expect(concentration(bubble({ top_outlets: [] }))).toBeNull();
  });
});

describe('topicGap', () => {
  const share = (key: string, read_share: number, available_share: number): Share => ({
    key,
    read_share,
    available_share,
    readings: 0,
  });

  it('finds the largest gap each way, leaving out stories without a category', () => {
    const gap = topicGap([
      share('world', 0.3, 0.2),
      share('none', 0, 0.2),
      share('tech', 0.4, 0.1),
      share('sport', 0, 0.1),
    ]);
    expect([gap?.over.key, gap?.under.key]).toEqual(['tech', 'sport']);
  });

  it('does not call "a lot" a topic read a little more than it is published', () => {
    expect(topicGap([share('games', 0.13, 0.05), share('world', 0.14, 0.21)])).toBeNull();
  });

  it('is null when reading follows what is published', () => {
    expect(topicGap([share('world', 0.52, 0.5), share('tech', 0.48, 0.5)])).toBeNull();
  });
});
