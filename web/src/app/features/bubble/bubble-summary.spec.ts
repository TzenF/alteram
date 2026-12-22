import { OutletReading } from '../../core/api/models';
import { bubble, share } from '../../testing';
import { concentration, mainCountries, topicGap } from './bubble-summary';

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
    expect(summary?.blocks.map((b) => [b.name, b.figure, b.main])).toEqual([
      ['A', '20 %', true],
      ['B', '15 %', true],
      ['C', '12 %', true],
      ['D', '10 %', false],
      ['Other outlets', '43 %', false],
    ]);
  });

  it('says "all" when nothing else was read', () => {
    const summary = concentration(bubble({ reading_count: 2, top_outlets: [outlet('A', 2, 1)] }));
    expect(summary?.title).toBe('One outlet makes up all of your reading');
    expect(summary?.blocks.length).toBe(1);
  });

  it('is null without readings', () => {
    expect(concentration(bubble({ top_outlets: [] }))).toBeNull();
  });
});

describe('topicGap', () => {
  it('finds what is read the most, and what is hardly read, leaving out stories without a category', () => {
    const gap = topicGap([
      share('world', 0.3, 0.2),
      share('none', 0, 0.2),
      share('tech', 0.4, 0.1),
      share('music', 0, 0.05),
      share('sport', 0, 0.1, 0, true),
    ]);
    expect([gap?.over.key, gap?.under.key]).toEqual(['tech', 'sport']);
  });

  it('does not call "a lot" a topic read a little more than it is published', () => {
    expect(topicGap([share('games', 0.13, 0.05), share('world', 0.05, 0.21, 2, true)])).toBeNull();
  });

  it('is null when a gap may be chance', () => {
    expect(topicGap([share('world', 0.7, 0.5), share('tech', 0.3, 0.5)])).toBeNull();
  });
});

describe('mainCountries', () => {
  it('adds up the small countries never read', () => {
    const shares = [
      share('FR', 0.9, 0.98, 9),
      share('JP', 0.1, 0.005, 1),
      share('KR', 0, 0.006),
      share('TH', 0, 0.009),
    ];
    const kept = mainCountries(shares);
    expect(kept.map((c) => c.key)).toEqual(['FR', 'JP', 'other']);
    expect(kept[2].available_share).toBeCloseTo(0.015);
  });

  it('leaves a single small country under its own name', () => {
    const shares = [share('FR', 1, 0.995, 3), share('KR', 0, 0.005)];
    expect(mainCountries(shares)).toEqual(shares);
  });
});
