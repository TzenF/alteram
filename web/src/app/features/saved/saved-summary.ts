/** Counts something in words: "1 story", "3 stories". */
function count(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** Says what is left to read: "2 stories and 1 article to read", "Nothing to read for now". */
export function counted(stories: number, articles: number): string {
  const parts = [
    stories ? count(stories, 'story', 'stories') : '',
    articles ? count(articles, 'article', 'articles') : '',
  ].filter(Boolean);
  return parts.length ? `${parts.join(' and ')} to read` : 'Nothing to read for now';
}
