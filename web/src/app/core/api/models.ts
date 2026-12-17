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
  /** Categories of the feeds that listed its articles (front pages left out). */
  categories: string[];
  /** Outlets expected to cover it: those that did, plus those following its categories. */
  expected_count: number;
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

/** An outlet expected to cover the event, with no article in its feeds. */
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

/** A news category, such as tech or music (GET /api/categories). */
export interface Category {
  slug: string;
  label: string;
}

/** A feed with its outlet, categories and fetch state (GET /api/sources). */
export interface FeedHealth {
  id: string;
  /** The outlet's name. */
  name: string;
  url: string;
  categories: string[];
  country: string;
  language: string;
  media_type: string;
  active: boolean;
  last_fetched_at: string | null;
  last_error: string | null;
  articles_24h: number;
}
