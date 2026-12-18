import { eventSummary } from '../testing';
import { coverage } from './coverage';

describe('coverage', () => {
  const of = (source_count: number, expected_count: number) =>
    coverage(eventSummary({ source_count, expected_count }));

  it('counts the outlets that had nothing', () => {
    expect(of(31, 46)).toEqual({
      expected: 46,
      missing: 15,
      share: 31 / 46,
      low: false,
      narrow: false,
    });
  });

  it('says when one of the two parts is too thin for text', () => {
    expect(of(9, 20).low).toBe(true);
    expect(of(10, 20).low).toBe(false);
    expect(of(18, 20).narrow).toBe(true);
  });

  it('never expects fewer outlets than those that covered it', () => {
    expect(of(4, 0)).toMatchObject({ expected: 4, missing: 0, share: 1 });
  });
});
