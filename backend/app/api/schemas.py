"""API input and output models."""

from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, Field, HttpUrl, StringConstraints

PASSWORD_MIN = 12
ReaderName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=40)]


class EventSummary(BaseModel):
    """An event in a list, with its coverage indicators."""

    id: UUID
    title: str
    title_language: str
    started_at: datetime
    updated_at: datetime
    source_count: int
    article_count: int
    countries: list[str]
    languages: list[str]
    categories: list[str]
    main_category: str | None
    expected_count: int


class ArticleOut(BaseModel):
    """An article inside an event."""

    id: UUID
    title: str
    language: str
    url: str
    published_at: datetime


class SourceCoverageOut(BaseModel):
    """How one source covered an event."""

    source_id: UUID
    name: str
    country: str
    media_type: str
    first_published_at: datetime
    delay_minutes: int
    articles: list[ArticleOut]


class CloseStory(BaseModel):
    """What an outlet absent from an event published closest to it, in another event."""

    event_id: UUID
    title: str
    language: str


class MissingSource(BaseModel):
    """A followed source with no article in the event."""

    name: str
    country: str
    language: str
    media_type: str
    feed_failing: bool
    close_story: CloseStory | None


class EventDetail(EventSummary):
    """An event with its coverage by source and the sources that did not cover it."""

    sources: list[SourceCoverageOut]
    first_sources: list[str]
    headlines: list[UUID]
    missing_sources: list[MissingSource]


class Category(BaseModel):
    """A news category, such as tech or music."""

    slug: str
    label: str


class FeedHealth(BaseModel):
    """A feed's outlet, categories and fetch state."""

    id: UUID
    name: str
    url: str
    categories: list[str]
    country: str
    language: str
    media_type: str
    active: bool
    last_fetched_at: datetime | None
    last_error: str | None
    articles_24h: int


class ShareOut(BaseModel):
    """One value of a dimension: its share of readings and of available articles."""

    key: str
    read_share: float
    available_share: float
    readings: float
    under_read: bool


class OutletReadingOut(BaseModel):
    """How often one outlet was read."""

    name: str
    readings: int
    share: float


class Bubble(BaseModel):
    """The reader's bubble over a period: variety, reading compared with what existed, missed stories."""

    days: int
    reading_count: int
    opened: list[str]
    not_opened: list[str]
    equal_outlets: float | None
    top_outlets: list[OutletReadingOut]
    categories: list[ShareOut]
    countries: list[ShareOut]
    languages: list[ShareOut]
    media_types: list[ShareOut]
    missed: list[EventSummary]


class ReadArticle(BaseModel):
    """What the reader opened on a story."""

    title: str
    language: str
    source_name: str


class SuggestedArticle(ReadArticle):
    """An article to open, by an outlet to discover."""

    id: UUID


class OtherSide(BaseModel):
    """A story the reader opened, and how an outlet they never open told it."""

    event_id: UUID
    main_category: str | None
    read: ReadArticle
    other: SuggestedArticle


class SuggestedStory(BaseModel):
    """A story to read; for a place, with the article of one of its outlets."""

    event: EventSummary
    article: SuggestedArticle | None


class BlindSpotOut(BaseModel):
    """A topic or a place hardly read, and stories to start with."""

    kind: Literal["category", "country"]
    key: str
    readings: float
    expected: float
    stories: list[SuggestedStory]


class ThresholdOut(BaseModel):
    """How many readings it takes to judge a topic or a place."""

    kind: Literal["category", "country"]
    key: str
    readings: int


class Recommendations(BaseModel):
    """What the reader could open to leave their bubble, from their last 30 days."""

    reading_count: int
    other_sides: list[OtherSide]
    blind_spots: list[BlindSpotOut]
    thresholds: list[ThresholdOut]
    main_countries: list[str]
    declined: list[str]


class SavedEvent(EventSummary):
    """An event kept for later, and when it was read."""

    saved_at: datetime
    read_at: datetime | None


class SavedArticle(BaseModel):
    """An article kept for later, when it was read, and how its event was covered."""

    id: UUID
    title: str
    language: str
    event_id: UUID | None
    source_name: str
    country: str
    published_at: datetime
    main_category: str | None
    source_count: int
    expected_count: int
    saved_at: datetime
    read_at: datetime | None


class SavedItems(BaseModel):
    """Everything the reader keeps, the last saved first."""

    events: list[SavedEvent]
    articles: list[SavedArticle]


class SavedUpdate(BaseModel):
    """Whether a saved item has been read."""

    read: bool


MediaType = Literal["newspaper", "magazine", "public_broadcaster", "broadcaster", "online"]


class FeedCreate(BaseModel):
    """A feed to add, to an existing outlet (by name) or a new one."""

    outlet: str = Field(min_length=1, max_length=100)
    url: HttpUrl
    country: str = Field(pattern=r"^[A-Za-z]{2}$")
    language: str = Field(pattern=r"^[a-z]{2}$")
    media_type: MediaType
    categories: list[str] = Field(min_length=1)


class FeedUpdate(BaseModel):
    """Changes to a feed; a field left out stays as it is."""

    active: bool | None = None
    language: str | None = Field(default=None, pattern=r"^[a-z]{2}$")
    categories: list[str] | None = Field(default=None, min_length=1)


class FeedCheckRequest(BaseModel):
    """A feed address to try before adding it."""

    url: HttpUrl


class FeedCheck(BaseModel):
    """What a feed returned when tried: its entries, or the error."""

    ok: bool
    entries: int
    titles: list[str]
    error: str | None


class Credentials(BaseModel):
    """What a reader types to sign in."""

    name: ReaderName
    password: str = Field(max_length=200)


class NewAccount(Credentials):
    """What a reader chooses to create an account."""

    password: str = Field(min_length=PASSWORD_MIN, max_length=200)


class Me(BaseModel):
    """The reader who is signed in."""

    name: str
    is_owner: bool


class WelcomeHeadline(BaseModel):
    """One outlet's headline on the welcome page's story."""

    title: str
    source_name: str
    language: str


class WelcomeStory(BaseModel):
    """The story shown to visitors, with the outlets that had nothing on it."""

    title: str
    title_language: str
    main_category: str | None
    source_count: int
    expected_count: int
    missing: list[MissingSource]
    headlines: list[WelcomeHeadline]


class Welcome(BaseModel):
    """What visitors see before signing in."""

    story: WelcomeStory | None
    outlet_count: int
    country_count: int
    article_count: int
