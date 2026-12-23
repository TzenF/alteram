import { DOCUMENT, Injectable, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  defaultIfEmpty,
  forkJoin,
  fromEvent,
  map,
  Observable,
  of,
  shareReplay,
  switchMap,
  tap,
  throwError,
} from 'rxjs';
import { NOW } from '../demo';
import { AlteramApi } from './alteram-api';
import {
  Bubble,
  Category,
  EventDetail,
  EventFilters,
  EventSummary,
  FeedCheck,
  FeedHealth,
  Recommendations,
  SavedArticle,
  SavedEvent,
  SavedItems,
  SavedKind,
  Welcome,
} from './models';

/** How many stories the real API lists at most. */
const LIST_LIMIT = 100;

/** The country, language and media type of each article of an event, by event id. */
type FilterValues = Record<string, [string, string, string][]>;

/** The sample reader's saved items, with the addresses of the articles. */
interface SavedFile {
  items: SavedItems;
  urls: Record<string, string>;
}

/** The API of the online demo: reads a frozen copy, and keeps saved items until the page is reloaded. */
@Injectable()
export class DemoApi extends AlteramApi {
  private readonly now = inject(NOW);

  private readonly eventList = this.file<EventSummary[]>('events').pipe(shareReplay(1));
  private readonly filterValues = this.file<FilterValues>('filters').pipe(shareReplay(1));
  private readonly savedFile = this.file<SavedFile>('saved').pipe(
    tap(({ items, urls }) => {
      this.kept = items;
      Object.entries(urls).forEach(([id, url]) => this.urls.set(id, url));
    }),
    shareReplay(1),
  );

  /** What is saved, and what was seen so far, to save it without a server. */
  private kept: SavedItems = { events: [], articles: [] };
  private readonly seenEvents = new Map<string, EventSummary>();
  private readonly seenArticles = new Map<string, Omit<SavedArticle, 'saved_at' | 'read_at'>>();
  private readonly urls = new Map<string, string>();

  constructor() {
    super();
    // The real API marks a saved article as read when it is opened; here nothing goes through a server.
    fromEvent<MouseEvent>(inject(DOCUMENT), 'click')
      .pipe(takeUntilDestroyed())
      .subscribe((click) => this.markOpened(click.target));
  }

  /** Nobody is signed in at first: the demo opens on the welcome page (see Session). */
  override me(): Observable<null> {
    return of(null);
  }

  /** Loads the welcome page as it was. */
  override welcome(): Observable<Welcome> {
    return this.file('welcome');
  }

  /** Lists the events of the copy that match the filters. */
  override events(filters: EventFilters = {}): Observable<EventSummary[]> {
    return forkJoin([this.eventList, this.filterValues]).pipe(
      map(([events, values]) =>
        events.filter((e) => matches(e, values[e.id] ?? [], filters)).slice(0, LIST_LIMIT),
      ),
      tap((events) => this.remember(events)),
    );
  }

  /** Loads one event of the copy. */
  override event(id: string): Observable<EventDetail> {
    return this.file<EventDetail>(`events/${encodeURIComponent(id)}`).pipe(
      tap((event) => {
        this.remember([event]);
        this.rememberArticles(event);
      }),
    );
  }

  /** Lists the categories. */
  override categories(): Observable<Category[]> {
    return this.file('categories');
  }

  /** Lists the feeds as they were. */
  override sources(): Observable<FeedHealth[]> {
    return this.file('sources');
  }

  /** Loads the sample reader's bubble. */
  override bubble(days: number): Observable<Bubble> {
    return this.file<Bubble>(`bubble-${days}`).pipe(tap(({ missed }) => this.remember(missed)));
  }

  /** Loads the sample reader's recommendations, then their stories, which hold the articles' addresses. */
  override recommendations(): Observable<Recommendations> {
    return this.file<Recommendations>('recommendations').pipe(
      switchMap((found) => {
        const ids = [
          ...found.other_sides.map((side) => side.event_id),
          ...found.blind_spots.flatMap((spot) => spot.stories.map((s) => s.event.id)),
        ];
        const stories = [...new Set(ids)].map((id) => this.event(id));
        return forkJoin(stories).pipe(
          map(() => found),
          defaultIfEmpty(found),
        );
      }),
    );
  }

  /** Refuses to decline a topic. */
  override declineTopic(): Observable<void> {
    return readOnly();
  }

  /** Refuses to accept a topic again. */
  override acceptTopic(): Observable<void> {
    return readOnly();
  }

  /** Lists what is kept, in memory. */
  override saved(): Observable<SavedItems> {
    return this.savedFile.pipe(map(() => this.kept));
  }

  /** Keeps an event or an article, first in the list. */
  override save(kind: SavedKind, id: string): Observable<void> {
    const fresh = { saved_at: this.now().toISOString(), read_at: null };
    const { events, articles } = this.kept;
    if (kind === 'events') {
      const event = this.seenEvents.get(id) ?? events.find((e) => e.id === id);
      this.kept = {
        articles,
        events: putFirst<SavedEvent>(events, event && { ...event, ...fresh }),
      };
    } else {
      const article = this.seenArticles.get(id) ?? articles.find((a) => a.id === id);
      this.kept = {
        events,
        articles: putFirst<SavedArticle>(articles, article && { ...article, ...fresh }),
      };
    }
    return of(undefined);
  }

  /** Marks a kept item as read. */
  override markSavedRead(kind: SavedKind, id: string): Observable<void> {
    const read_at = this.now().toISOString();
    const mark = <T extends { id: string }>(items: T[]) =>
      items.map((item) => (item.id === id ? { ...item, read_at } : item));
    this.kept = { ...this.kept, [kind]: mark<SavedEvent | SavedArticle>(this.kept[kind]) };
    return of(undefined);
  }

  /** Removes a kept item. */
  override removeSaved(kind: SavedKind, id: string): Observable<void> {
    const left = (this.kept[kind] as { id: string }[]).filter((item) => item.id !== id);
    this.kept = { ...this.kept, [kind]: left };
    return of(undefined);
  }

  /** Returns the address of the article itself: the demo logs nothing. */
  override openArticleUrl(articleId: string): string {
    return this.urls.get(articleId) ?? '';
  }

  /** Refuses to try a feed. */
  override checkFeed(): Observable<FeedCheck> {
    return readOnly();
  }

  /** Refuses to add a feed. */
  override addFeed(): Observable<{ id: string }> {
    return readOnly();
  }

  /** Refuses to change a feed. */
  override updateFeed(): Observable<void> {
    return readOnly();
  }

  /** Reads one file of the copy; its address is relative to the folder the demo is published in. */
  private file<T>(path: string): Observable<T> {
    return this.http.get<T>(`demo/${path}.json`);
  }

  /** Keeps the summaries of the events shown. */
  private remember(events: EventSummary[]): void {
    events.forEach((event) => this.seenEvents.set(event.id, event));
  }

  /** Keeps an event's articles, with their addresses. */
  private rememberArticles(event: EventDetail): void {
    for (const source of event.sources) {
      for (const article of source.articles) {
        this.urls.set(article.id, article.url);
        this.seenArticles.set(article.id, {
          id: article.id,
          title: article.title,
          language: article.language,
          event_id: event.id,
          source_name: source.name,
          country: source.country,
          published_at: article.published_at,
          main_category: event.main_category,
          source_count: event.source_count,
          expected_count: event.expected_count,
        });
      }
    }
  }

  /** Marks a saved article as read when the link clicked opens it. */
  private markOpened(target: EventTarget | null): void {
    const href = target instanceof Element ? target.closest('a')?.getAttribute('href') : null;
    const opened = this.kept.articles.find((a) => !a.read_at && this.urls.get(a.id) === href);
    if (opened) {
      this.markSavedRead('articles', opened.id);
    }
  }
}

/** Tells whether an event passes the filters: one of its articles must match all those on the outlet. */
function matches(
  event: EventSummary,
  values: [string, string, string][],
  { category, country, language, media_type }: EventFilters,
): boolean {
  const wanted = [country, language, media_type];
  return (
    (!category || event.categories.includes(category)) &&
    (wanted.every((w) => !w) || values.some((v) => wanted.every((w, i) => !w || w === v[i])))
  );
}

/** Puts an item first in a list, in place of its previous copy; leaves the list as it is without item. */
function putFirst<T extends { id: string }>(items: T[], item: T | undefined): T[] {
  return item ? [item, ...items.filter((i) => i.id !== item.id)] : items;
}

/** Refuses a change the demo has no server for. */
function readOnly(): Observable<never> {
  return throwError(() => new Error('The demo is read-only'));
}
