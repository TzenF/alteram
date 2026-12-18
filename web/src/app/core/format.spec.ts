import {
  countryInSentence,
  countryName,
  formatDelay,
  languageName,
  mediaTypeName,
  percent,
  signedPoints,
  timeAgo,
} from './format';

describe('format', () => {
  it('names known languages and keeps unknown codes readable', () => {
    expect(languageName('fr')).toBe('French');
    expect(languageName('de')).toBe('DE');
  });

  it('names countries, with an article when a sentence needs one', () => {
    expect(['FR', 'GB', 'US', 'HK'].map(countryName)).toEqual(['France', 'UK', 'US', 'Hong Kong']);
    expect(['FR', 'GB'].map(countryInSentence)).toEqual(['France', 'the UK']);
  });

  it('signs gaps in points', () => {
    expect([0.194, -0.08, 0.001].map(signedPoints)).toEqual(['+19', '−8', '0']);
  });

  it('formats delays after the first publisher', () => {
    expect(formatDelay(0)).toBe('first');
    expect(formatDelay(45)).toBe('+45 min');
    expect(formatDelay(125)).toBe('+2 h 05');
  });

  it('formats shares and media types', () => {
    expect(percent(0.191)).toBe('19 %');
    expect(percent(0.001)).toBe('< 1 %');
    expect(percent(0)).toBe('0 %');
    expect(mediaTypeName('public_broadcaster')).toBe('public broadcaster');
  });

  it('formats how long ago a date was', () => {
    const now = new Date('2026-12-16T12:00:00Z');
    expect(timeAgo('2026-12-16T11:59:50Z', now)).toBe('just now');
    expect(timeAgo('2026-12-16T11:48:00Z', now)).toBe('12 min ago');
    expect(timeAgo('2026-12-16T09:00:00Z', now)).toBe('3 h ago');
    expect(timeAgo('2026-12-13T12:00:00Z', now)).toBe('3 days ago');
  });
});
