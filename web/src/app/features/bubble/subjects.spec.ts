import { recommendations } from '../../testing';
import { blindSpotTitle, progress, subjectName } from './subjects';

describe('subjects', () => {
  const topic = (slug: string) => (slug === 'world' ? 'world news' : slug);
  const countries = ['FR', 'US', 'GB'];

  it('names topics and places inside a sentence', () => {
    expect(subjectName({ kind: 'category', key: 'world' }, topic)).toBe('world news');
    expect(subjectName({ kind: 'country', key: 'GB' }, topic)).toBe('the UK');
    expect(subjectName({ kind: 'country', key: 'elsewhere' }, topic)).toBe('the other countries');
  });

  it('says what the figure of a blind spot counts', () => {
    const title = (kind: 'category' | 'country', key: string, readings: number) =>
      blindSpotTitle({ kind, key, readings, expected: 6.6, stories: [] }, countries, topic);
    expect(title('category', 'sport', 1.2)).toBe('sport article, instead of about 7');
    expect(title('category', 'world', 0)).toBe('world news articles, instead of about 7');
    expect(title('country', 'US', 2)).toBe('articles from the US, instead of about 7');
    expect(title('country', 'elsewhere', 0)).toBe(
      'articles from outside France, the US and the UK, instead of about 7',
    );
  });

  it('tells how far the next answer is', () => {
    const at = (reading_count: number) => progress(recommendations({ reading_count }), topic);
    expect(at(6)).toMatchObject({ early: true, left: 5, share: 6 / 11 });
    expect(at(6).next).toBe(
      'France from about 11 articles, world news from about 23 and tech from about 85',
    );
    expect(at(60)).toMatchObject({ early: false, left: 25, next: 'tech from about 85 articles' });
    expect(at(100)).toMatchObject({ early: false, left: 0, next: '', share: 1 });
  });

  it('copes with a radar that published nothing', () => {
    const nothing = recommendations({ reading_count: 0, thresholds: [] });
    expect(progress(nothing, topic)).toMatchObject({ next: '', left: 0, share: 0 });
  });
});
