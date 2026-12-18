import { counted } from './saved-summary';

describe('counted', () => {
  it('says what is left to read', () => {
    expect(counted(2, 1)).toBe('2 stories and 1 article to read');
    expect(counted(1, 0)).toBe('1 story to read');
    expect(counted(0, 3)).toBe('3 articles to read');
    expect(counted(0, 0)).toBe('Nothing to read for now');
  });
});
