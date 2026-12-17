"""API input and output models."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel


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
