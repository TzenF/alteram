"""RSS/Atom adapter: fetches a feed politely and parses its entries."""

from dataclasses import dataclass, field
from datetime import UTC, datetime

import feedparser
import httpx

from app.domain.article import ParsedArticle, canonical_url, clean_text, make_excerpt


@dataclass(frozen=True)
class FetchResult:
    """What one fetch brought back: new entries, unchanged feed, or an error."""

    articles: list[ParsedArticle] = field(default_factory=list)
    not_modified: bool = False
    etag: str | None = None
    last_modified: str | None = None
    error: str | None = None


def _entry_date(entry: feedparser.FeedParserDict) -> datetime | None:
    """Return the entry's publication date (or update date) in UTC, if any."""
    parsed = entry.get("published_parsed") or entry.get("updated_parsed")
    return datetime(*parsed[:6], tzinfo=UTC) if parsed else None


def parse_feed(content: bytes) -> list[ParsedArticle]:
    """Parse feed content into articles, skipping entries without link or title."""
    articles = []
    for entry in feedparser.parse(content).entries:
        link, title = entry.get("link"), clean_text(entry.get("title"))
        if link and title:
            articles.append(
                ParsedArticle(
                    url=canonical_url(link),
                    title=title,
                    excerpt=make_excerpt(entry.get("summary")),
                    published_at=_entry_date(entry),
                )
            )
    return articles


async def fetch_feed(
    client: httpx.AsyncClient, url: str, etag: str | None, last_modified: str | None
) -> FetchResult:
    """Download a feed with a conditional GET and parse it."""
    headers = {}
    if etag:
        headers["If-None-Match"] = etag
    if last_modified:
        headers["If-Modified-Since"] = last_modified
    try:
        response = await client.get(url, headers=headers)
        if response.status_code == 304:
            return FetchResult(not_modified=True, etag=etag, last_modified=last_modified)
        response.raise_for_status()
    except httpx.HTTPError as error:
        first_line = str(error).splitlines()[0] if str(error) else ""
        return FetchResult(error=f"{type(error).__name__}: {first_line}"[:500])
    articles = parse_feed(response.content)
    if not articles:
        return FetchResult(error="no usable entries")
    return FetchResult(
        articles=articles,
        etag=response.headers.get("etag"),
        last_modified=response.headers.get("last-modified"),
    )
