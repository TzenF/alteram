import { Provider, signal } from '@angular/core';
import {
  Bubble,
  Category,
  EventDetail,
  EventSummary,
  FeedHealth,
  SavedArticle,
  SavedEvent,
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
    started_at: '2026-12-16T10:00:00Z',
    updated_at: '2026-12-16T14:00:00Z',
    source_count: 3,
    article_count: 4,
    countries: ['FR', 'GB', 'US'],
    languages: ['en', 'fr'],
    first_source: 'Al Jazeera',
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
        language: 'en',
        media_type: 'broadcaster',
        first_published_at: '2026-12-16T10:00:00Z',
        delay_minutes: 0,
        articles: [
          {
            id: 'a1',
            title: 'Israeli fire hits UN post',
            url: 'https://aj.test/a1',
            published_at: '2026-12-16T10:00:00Z',
          },
        ],
      },
      {
        source_id: 's2',
        name: 'RFI',
        country: 'FR',
        language: 'fr',
        media_type: 'public_broadcaster',
        first_published_at: '2026-12-16T11:20:00Z',
        delay_minutes: 80,
        articles: [
          {
            id: 'a2',
            title: 'Deux casques bleus tués',
            url: 'https://rfi.test/a2',
            published_at: '2026-12-16T11:20:00Z',
          },
        ],
      },
    ],
    headlines: ['a1', 'a2'],
    missing_sources: [
      {
        name: 'Le Monde',
        country: 'FR',
        language: 'fr',
        media_type: 'newspaper',
        feed_failing: false,
      },
      {
        name: 'The Independent',
        country: 'GB',
        language: 'en',
        media_type: 'newspaper',
        feed_failing: true,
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

/** Builds a bubble for tests: four readings from three outlets, mostly world news, one missed story. */
export function bubble(overrides: Partial<Bubble> = {}): Bubble {
  return {
    days: 7,
    reading_count: 4,
    opened: ['RFI', 'Libération', 'The Guardian'],
    not_opened: ['BBC News', 'Wired'],
    diversity: 0.2268,
    top_outlets: [
      { name: 'RFI', readings: 2, share: 0.5 },
      { name: 'Libération', readings: 1, share: 0.25 },
    ],
    categories: [
      { key: 'world', read_share: 0.75, available_share: 0.19, readings: 3 },
      { key: 'none', read_share: 0, available_share: 0.09, readings: 0 },
      { key: 'tech', read_share: 0.25, available_share: 0.07, readings: 1 },
    ],
    countries: [{ key: 'FR', read_share: 0.75, available_share: 0.4, readings: 3 }],
    languages: [{ key: 'fr', read_share: 0.75, available_share: 0.4, readings: 3 }],
    media_types: [
      { key: 'public_broadcaster', read_share: 0.5, available_share: 0.3, readings: 2 },
    ],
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
