import { CATEGORIES, feedHealth } from '../../testing';
import { categoryCounts, countrySpread, feedProblem, outletsIn } from './sources-summary';

describe('sources summary', () => {
  const feeds = [
    feedHealth({ id: '1', name: 'Wired', country: 'US', categories: ['tech'] }),
    feedHealth({ id: '2', name: 'BBC News', country: 'GB', categories: ['tech', 'world'] }),
    feedHealth({ id: '3', name: 'BBC News', country: 'GB', categories: ['tech'] }),
    feedHealth({
      id: '4',
      name: 'Ars Technica',
      country: 'US',
      categories: ['tech'],
      active: false,
    }),
  ];

  it('counts each outlet once per category, without its inactive feeds', () => {
    const counts = categoryCounts(feeds, CATEGORIES).map((c) => [c.slug, c.outlets]);
    expect(counts).toEqual([
      ['world', 1],
      ['tech', 2],
      ['music', 0],
      ['general', 0],
    ]);
  });

  it('groups feeds by outlet, inactive outlets last', () => {
    const outlets = outletsIn(feeds, 'tech').map((o) => [o.name, o.feeds.map((f) => f.id)]);
    expect(outlets).toEqual([
      ['BBC News', ['2', '3']],
      ['Wired', ['1']],
      ['Ars Technica', ['4']],
    ]);
  });

  it('says where the outlets are, grouping the smaller countries', () => {
    const at = (name: string, country: string) => feedHealth({ name, country });
    const spread = countrySpread([
      ...['a', 'b', 'c', 'd'].map((n) => at(n, 'FR')),
      ...['e', 'f', 'g'].map((n) => at(n, 'US')),
      ...['h', 'i'].map((n) => at(n, 'GB')),
      at('j', 'DE'),
    ]);
    expect(spread?.title).toBe('9 of your 10 outlets are in France, the US and the UK');
    expect(spread?.blocks.map((b) => `${b.figure} ${b.name}`)).toEqual([
      '4 France',
      '3 US',
      '2 UK',
      '1 Other',
    ]);
    expect(spread?.others).toEqual(['Germany']);
    expect(countrySpread([at('a', 'FR')])?.title).toBe('All your outlets are in France');
    expect(countrySpread([])).toBeNull();
  });

  it('explains why a feed fails, and keeps an unknown error as it is', () => {
    const http = (code: number) => `HTTPStatusError: Client error '${code} ' for url 'https://x'`;
    expect(feedProblem(http(429))).toContain('slow down');
    expect(feedProblem(http(404))).toContain('nothing at this address');
    expect(feedProblem('ReadTimeout: ')).toBe('The site took too long to answer.');
    expect(feedProblem('ConnectError: ')).toBe('The site could not be reached.');
    expect(feedProblem('Odd: error')).toBe('Odd: error');
  });
});
