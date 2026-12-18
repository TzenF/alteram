import { eventDetail } from '../testing';
import { EventDetail } from './api/models';
import { countryCoverage } from './country-coverage';

describe('countryCoverage', () => {
  /** Builds an event from "country: [covered, missing]" counts. */
  function event(counts: Record<string, [number, number]>): EventDetail {
    const base = eventDetail();
    const entries = Object.entries(counts);
    return eventDetail({
      sources: entries.flatMap(([country, [covered]]) =>
        Array.from({ length: covered }, (_, i) => ({
          ...base.sources[0],
          name: `${country}${i}`,
          country,
        })),
      ),
      missing_sources: entries.flatMap(([country, [, missing]]) =>
        Array.from({ length: missing }, () => ({ ...base.missing_sources[0], country })),
      ),
    });
  }

  it('counts the outlets of each country, the largest first, and says where it was covered most', () => {
    const coverage = countryCoverage(event({ GB: [3, 0], FR: [1, 3] }));
    expect(coverage?.title).toBe('Most covered in the UK, least in France');
    expect(coverage?.places).toEqual([
      { name: 'France', covered: 1, expected: 4, share: 0.25, outlets: ['FR0'] },
      { name: 'UK', covered: 3, expected: 3, share: 1, outlets: ['GB0', 'GB1', 'GB2'] },
    ]);
  });

  it('puts the smaller countries together', () => {
    const places = countryCoverage(
      event({ FR: [5, 0], US: [4, 0], GB: [3, 0], QA: [1, 0], DE: [0, 1] }),
    )?.places;
    expect(places?.map((p) => p.name)).toEqual(['France', 'US', 'UK', 'Elsewhere']);
    expect(places?.[3]).toMatchObject({ covered: 1, expected: 2, outlets: ['QA0'] });
  });

  it('names no country that shares its rank', () => {
    const title = (counts: Record<string, [number, number]>) =>
      countryCoverage(event(counts))?.title;
    expect(title({ FR: [2, 2], GB: [0, 5], US: [0, 5] })).toBe('Most covered in France');
    expect(title({ FR: [4, 0], GB: [3, 0], US: [0, 5] })).toBe('Least covered in the US');
    expect(title({ FR: [4, 0], GB: [3, 0] })).toBe('Country by country');
  });

  it('compares no country on one or two outlets', () => {
    expect(countryCoverage(event({ FR: [3, 1], QA: [1, 0] }))?.title).toBe('Country by country');
  });

  it('says nothing when every outlet comes from the same country', () => {
    expect(countryCoverage(event({ FR: [2, 1] }))).toBeNull();
  });
});
