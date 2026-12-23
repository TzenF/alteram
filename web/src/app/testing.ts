import { Provider, signal } from '@angular/core';
import {
  Bubble,
  Category,
  EventDetail,
  EventSummary,
  FeedHealth,
  MissingSource,
  Recommendations,
  SavedArticle,
  SavedEvent,
  Share,
  Welcome,
} from './core/api/models';
import { Session } from './core/session';

/** Signs a reader in for a test: the owner, or another account. */
export function signedIn(isOwner = true): Provider {
  const me = signal({ name: 'Ada', is_owner: isOwner });
  return { provide: Session, useValue: { me, signOut: () => undefined } };
}

/** Builds an event summary for tests, with sensible defaults. */
export function eventSummary(overrides: Partial<EventSummary> = {}): EventSummary {
  return {
    id: 'e1',
    title: 'Two peacekeepers killed in Syria',
    title_language: 'en',
    started_at: '2026-12-16T10:00:00Z',
    updated_at: '2026-12-16T14:00:00Z',
    source_count: 3,
    article_count: 4,
    countries: ['FR', 'GB', 'US'],
    languages: ['en', 'fr'],
    categories: ['world'],
    main_category: 'world',
    expected_count: 5,
    ...overrides,
  };
}

/** Builds an event detail for tests: two sources covered it, two did not (one with a failing feed). */
export function eventDetail(overrides: Partial<EventDetail> = {}): EventDetail {
  return {
    ...eventSummary({ source_count: 2 }),
    sources: [
      {
        source_id: 's1',
        name: 'Al Jazeera',
        country: 'QA',
        media_type: 'broadcaster',
        first_published_at: '2026-12-16T10:00:00Z',
        delay_minutes: 0,
        articles: [
          {
            id: 'a1',
            title: 'Israeli fire hits UN post',
            language: 'en',
            url: 'https://aj.test/a1',
            published_at: '2026-12-16T10:00:00Z',
          },
        ],
      },
      {
        source_id: 's2',
        name: 'RFI',
        country: 'FR',
        media_type: 'public_broadcaster',
        first_published_at: '2026-12-16T11:20:00Z',
        delay_minutes: 80,
        articles: [
          {
            id: 'a2',
            title: 'Deux casques bleus tués',
            language: 'fr',
            url: 'https://rfi.test/a2',
            published_at: '2026-12-16T11:20:00Z',
          },
        ],
      },
    ],
    first_sources: ['Al Jazeera'],
    headlines: ['a1', 'a2'],
    missing_sources: [
      {
        name: 'Le Monde',
        country: 'FR',
        language: 'fr',
        media_type: 'newspaper',
        feed_failing: false,
        close_story: null,
      },
      {
        name: 'The Independent',
        country: 'GB',
        language: 'en',
        media_type: 'newspaper',
        feed_failing: true,
        close_story: null,
      },
    ],
    ...overrides,
  };
}

/** The categories as the API lists them, shortened for tests. */
export const CATEGORIES: Category[] = [
  { slug: 'world', label: 'World' },
  { slug: 'tech', label: 'Tech' },
  { slug: 'music', label: 'Music' },
  { slug: 'general', label: 'Front pages' },
];

/** Builds a feed health row for tests. */
export function feedHealth(overrides: Partial<FeedHealth> = {}): FeedHealth {
  return {
    id: 'f1',
    name: 'BBC News',
    url: 'https://feeds.bbci.co.uk/news/world/rss.xml',
    categories: ['world'],
    country: 'GB',
    language: 'en',
    media_type: 'public_broadcaster',
    active: true,
    last_fetched_at: new Date().toISOString(),
    last_error: null,
    articles_24h: 27,
    ...overrides,
  };
}

/** Builds one value of a dimension for tests; `under_read` is the API's verdict. */
export function share(
  key: string,
  read_share: number,
  available_share: number,
  readings = 0,
  under_read = false,
): Share {
  return { key, read_share, available_share, readings, under_read };
}

/** Builds a bubble for tests: four readings from three outlets, mostly world news, one missed story. */
export function bubble(overrides: Partial<Bubble> = {}): Bubble {
  return {
    days: 7,
    reading_count: 4,
    opened: ['RFI', 'Libération', 'The Guardian'],
    not_opened: ['BBC News', 'Wired'],
    equal_outlets: 2.83,
    top_outlets: [
      { name: 'RFI', readings: 2, share: 0.5 },
      { name: 'Libération', readings: 1, share: 0.25 },
    ],
    categories: [
      share('world', 0.75, 0.19, 3),
      share('none', 0, 0.09, 0),
      share('tech', 0.25, 0.07, 1),
    ],
    countries: [share('FR', 0.75, 0.4, 3)],
    languages: [share('fr', 0.75, 0.4, 3)],
    media_types: [share('public_broadcaster', 0.5, 0.3, 2)],
    missed: [
      eventSummary({ id: 'e9', title: 'TikTok fined', source_count: 18, expected_count: 31 }),
    ],
    ...overrides,
  };
}

/** Builds a saved event for tests, still to read. */
export function savedEvent(overrides: Partial<SavedEvent> = {}): SavedEvent {
  return { ...eventSummary(), saved_at: '2026-12-17T08:00:00Z', read_at: null, ...overrides };
}

/** Builds a saved article for tests, still to read. */
export function savedArticle(overrides: Partial<SavedArticle> = {}): SavedArticle {
  return {
    id: 'a2',
    title: 'Deux casques bleus tués',
    language: 'fr',
    event_id: 'e1',
    source_name: 'RFI',
    country: 'FR',
    published_at: new Date().toISOString(),
    main_category: 'world',
    source_count: 3,
    expected_count: 5,
    saved_at: '2026-12-17T09:00:00Z',
    read_at: null,
    ...overrides,
  };
}

/** Builds the welcome page's data for tests: a story that two outlets of four ran. */
export function welcome(overrides: Partial<Welcome> = {}): Welcome {
  return {
    story: {
      title: 'EU fines TikTok',
      title_language: 'en',
      main_category: 'economy',
      source_count: 2,
      expected_count: 4,
      missing: eventDetail().missing_sources,
      headlines: [
        { title: 'TikTok fined by EU', source_name: 'Sky News', language: 'en' },
        { title: 'TikTok : une amende record', source_name: 'Le Monde', language: 'fr' },
      ],
    },
    outlet_count: 98,
    country_count: 9,
    article_count: 3942,
    ...overrides,
  };
}

/** Builds recommendations for tests: one story told by two outlets, no sport and nothing from small countries. */
export function recommendations(overrides: Partial<Recommendations> = {}): Recommendations {
  return {
    reading_count: 60,
    other_sides: [
      {
        event_id: 'e1',
        main_category: 'world',
        read: { title: 'Deux casques bleus tués', language: 'fr', source_name: 'RFI' },
        other: {
          id: 'a7',
          title: 'Israeli forces fire by mistake',
          language: 'en',
          source_name: 'Fox News',
        },
      },
    ],
    blind_spots: [
      {
        kind: 'category',
        key: 'music',
        readings: 1.2,
        expected: 6.6,
        stories: [{ event: eventSummary({ id: 'e9', main_category: 'music' }), article: null }],
      },
      {
        kind: 'country',
        key: 'elsewhere',
        readings: 0,
        expected: 5.7,
        stories: [
          {
            event: eventSummary({ id: 'e8' }),
            article: { id: 'a8', title: 'Syria: UN outraged', language: 'en', source_name: 'DW' },
          },
        ],
      },
    ],
    thresholds: [
      { kind: 'country', key: 'FR', readings: 11 },
      { kind: 'category', key: 'world', readings: 23 },
      { kind: 'category', key: 'tech', readings: 85 },
    ],
    main_countries: ['FR', 'US', 'GB'],
    declined: [],
    ...overrides,
  };
}

/** Builds an absent outlet that ran a close story, for tests. */
export function closeOutlet(name = 'NPR'): MissingSource {
  return {
    ...eventDetail().missing_sources[0],
    name,
    close_story: { event_id: 'e7', title: 'UN demands an inquiry', language: 'en' },
  };
}
