/** The reader who is signed in (GET /api/auth/me). */
export interface Me {
  name: string;
  /** The first account, the only one that can change the sources. */
  is_owner: boolean;
}

/** What visitors see before signing in (GET /api/welcome). */
export interface Welcome {
  /** The most covered story of the moment, or null when there is none. */
  story: WelcomeStory | null;
  outlet_count: number;
  country_count: number;
  /** Articles published in the last 24 hours. */
  article_count: number;
}

/** The story shown to visitors. */
export interface WelcomeStory {
  title: string;
  title_language: string;
  main_category: string | null;
  source_count: number;
  expected_count: number;
  missing: MissingSource[];
  /** Two outlets' headlines, in two languages when possible. */
  headlines: { title: string; source_name: string; language: string }[];
}

/** An event in a list, with its coverage indicators (GET /api/events). */
export interface EventSummary {
  id: string;
  title: string;
  /** The language of the article the title comes from. */
  title_language: string;
  started_at: string;
  updated_at: string;
  source_count: number;
  article_count: number;
  countries: string[];
  languages: string[];
  /** Categories of the feeds that listed its articles (front pages left out). */
  categories: string[];
  /** The one that gives the story its colour; null when only front pages listed it. */
  main_category: string | null;
  /** Outlets expected to cover it: those that did, plus those following its categories. */
  expected_count: number;
}

/** Filters on the event list; each one left out (or null) means "any". */
export interface EventFilters {
  category?: string | null;
  country?: string | null;
  language?: string | null;
  media_type?: string | null;
}

/** An article inside an event. */
export interface Article {
  id: string;
  title: string;
  language: string;
  url: string;
  published_at: string;
}

/** How one source covered an event. */
export interface SourceCoverage {
  source_id: string;
  name: string;
  country: string;
  media_type: string;
  first_published_at: string;
  delay_minutes: number;
  articles: Article[];
}

/** What an outlet absent from an event published closest to it, in another event. */
export interface CloseStory {
  event_id: string;
  title: string;
  language: string;
}

/** An outlet expected to cover the event, with no article in it. */
export interface MissingSource {
  name: string;
  country: string;
  language: string;
  media_type: string;
  feed_failing: boolean;
  close_story: CloseStory | null;
}

/** An event with its coverage by source (GET /api/events/{id}). */
export interface EventDetail extends EventSummary {
  sources: SourceCoverage[];
  /** Who published first; empty when it cannot be known. */
  first_sources: string[];
  /** Ids of up to three articles whose headlines differ the most, the earliest first. */
  headlines: string[];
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

/** One value of a dimension (a category, a country…): its share of readings and of available articles. */
export interface Share {
  key: string;
  read_share: number;
  available_share: number;
  readings: number;
  /** So few readings can hardly be chance. */
  under_read: boolean;
}

/** How often one outlet was read. */
export interface OutletReading {
  name: string;
  readings: number;
  share: number;
}

/** The reader's bubble over a period (GET /api/bubble). */
export interface Bubble {
  days: number;
  reading_count: number;
  /** Followed outlets opened in the period, the most read first. */
  opened: string[];
  /** The other followed outlets, in alphabetical order. */
  not_opened: string[];
  /** How many outlets, read equally, would be as varied; null without readings. */
  equal_outlets: number | null;
  top_outlets: OutletReading[];
  categories: Share[];
  countries: Share[];
  languages: Share[];
  media_types: Share[];
  missed: EventSummary[];
}

/** An article to open, by an outlet to discover. */
export interface SuggestedArticle {
  id: string;
  title: string;
  language: string;
  source_name: string;
}

/** A story the reader opened, and how an outlet they never open told it. */
export interface OtherSide {
  event_id: string;
  main_category: string | null;
  read: Omit<SuggestedArticle, 'id'>;
  other: SuggestedArticle;
}

/** A topic (category slug) or a place (country code, or "elsewhere" for the small countries together). */
export interface Subject {
  kind: 'category' | 'country';
  key: string;
}

/** A topic or a place hardly read: the readings counted, those expected at random, and stories to start with. */
export interface BlindSpot extends Subject {
  readings: number;
  expected: number;
  /** For a place, each story comes with the article of one of its outlets. */
  stories: { event: EventSummary; article: SuggestedArticle | null }[];
}

/** What to open to leave one's bubble, from the last 30 days (GET /api/recommendations). */
export interface Recommendations {
  reading_count: number;
  other_sides: OtherSide[];
  blind_spots: BlindSpot[];
  /** How many readings it takes to judge each topic and place, the soonest first. */
  thresholds: (Subject & { readings: number })[];
  /** The countries judged on their own; the others are "elsewhere". */
  main_countries: string[];
  /** Topics the reader does not want to be suggested. */
  declined: string[];
}

/** What can be kept for later, as it is named in the API's addresses. */
export type SavedKind = 'events' | 'articles';

/** An event kept for later. */
export interface SavedEvent extends EventSummary {
  saved_at: string;
  /** When it was read, or null when it is still to read. */
  read_at: string | null;
}

/** An article kept for later. */
export interface SavedArticle {
  id: string;
  title: string;
  language: string;
  event_id: string | null;
  source_name: string;
  country: string;
  published_at: string;
  main_category: string | null;
  /** Outlets that ran its story, and those expected to. */
  source_count: number;
  expected_count: number;
  saved_at: string;
  read_at: string | null;
}

/** Everything the reader keeps, the last saved first (GET /api/saved). */
export interface SavedItems {
  events: SavedEvent[];
  articles: SavedArticle[];
}

/** The media types an outlet can have. */
export const MEDIA_TYPES = [
  'newspaper',
  'magazine',
  'public_broadcaster',
  'broadcaster',
  'online',
] as const;
export type MediaType = (typeof MEDIA_TYPES)[number];

/** A feed to add, to an existing outlet (by name) or a new one (POST /api/feeds). */
export interface FeedCreate {
  outlet: string;
  url: string;
  country: string;
  language: string;
  media_type: MediaType;
  categories: string[];
}

/** Changes to a feed; a field left out stays as it is (PATCH /api/feeds/{id}). */
export interface FeedUpdate {
  active?: boolean;
  language?: string;
  categories?: string[];
}

/** What a feed returned when tried (POST /api/feeds/check). */
export interface FeedCheck {
  ok: boolean;
  entries: number;
  titles: string[];
  error: string | null;
}
