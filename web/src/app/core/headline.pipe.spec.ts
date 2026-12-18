import { HeadlinePipe } from './headline.pipe';

describe('HeadlinePipe', () => {
  const headline = (title: string) => new HeadlinePipe().transform(title);

  it('keeps French punctuation with its word', () => {
    expect(headline('Kolinka : « Non » ?')).toBe('Kolinka\u00a0: «\u00a0Non\u00a0»\u00a0?');
  });

  it('leaves English titles as they are', () => {
    expect(headline('UK: what now?')).toBe('UK: what now?');
  });
});
