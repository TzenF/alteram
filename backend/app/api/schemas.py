"""API input and output models."""

from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field, HttpUrl


class EventSummary(BaseModel):
    """An event in a list, with its coverage indicators."""

    id: UUID
    title: str
    started_at: datetime
    updated_at: datetime
    source_count: int
    article_count: int
    countries: list[str]
    languages: list[str]
    first_source: str
    categories: list[str]
    main_category: str | None
    expected_count: int


class ArticleOut(BaseModel):
    """An article inside an event."""

    id: UUID
    title: str
    url: str
    published_at: datetime


class SourceCoverageOut(BaseModel):
    """How one source covered an event."""

    source_id: UUID
    name: str
    country: str
    language: str
    media_type: str
    first_published_at: datetime
    delay_minutes: int
    articles: list[ArticleOut]


class MissingSource(BaseModel):
    """A followed source with no article in the event."""

    name: str
    country: str
    language: str
    media_type: str
    feed_failing: bool


class EventDetail(EventSummary):
    """An event with its coverage by source and the sources that did not cover it."""

    sources: list[SourceCoverageOut]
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


class OutletReadingOut(BaseModel):
    """How often one outlet was read."""

    name: str
    readings: int
    share: float


class Bubble(BaseModel):
    """The reader's bubble over a period: diversity, reading compared with what existed, missed stories."""

    days: int
    reading_count: int
    opened: list[str]
    not_opened: list[str]
    diversity: float | None
    top_outlets: list[OutletReadingOut]
    categories: list[ShareOut]
    countries: list[ShareOut]
    languages: list[ShareOut]
    media_types: list[ShareOut]
    missed: list[EventSummary]


class SavedEvent(EventSummary):
    """An event kept for later, and when it was read."""

    saved_at: datetime
    read_at: datetime | None


class SavedArticle(BaseModel):
    """An article kept for later, when it was read, and how its event was covered."""

    id: UUID
    title: str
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
