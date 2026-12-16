/** An event in a list, with its coverage indicators (GET /api/events). */
export interface EventSummary {
  id: string;
  title: string;
  started_at: string;
  updated_at: string;
  source_count: number;
  article_count: number;
  countries: string[];
  languages: string[];
  first_source: string;
}

/** An article inside an event. */
export interface Article {
  id: string;
  title: string;
  url: string;
  published_at: string;
}

/** How one source covered an event. */
export interface SourceCoverage {
  source_id: string;
  name: string;
  country: string;
  language: string;
  media_type: string;
  first_published_at: string;
  delay_minutes: number;
  articles: Article[];
}

/** A followed source with no article in the event. */
export interface MissingSource {
  name: string;
  country: string;
  language: string;
  media_type: string;
  feed_failing: boolean;
}

/** An event with its coverage by source (GET /api/events/{id}). */
export interface EventDetail extends EventSummary {
  sources: SourceCoverage[];
  missing_sources: MissingSource[];
}

/** A source's fetch state (GET /api/sources). */
export interface SourceHealth {
  id: string;
  name: string;
  country: string;
  language: string;
  media_type: string;
  active: boolean;
  last_fetched_at: string | null;
  last_error: string | null;
  articles_24h: number;
}
