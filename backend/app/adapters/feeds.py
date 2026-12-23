"""RSS/Atom adapter: fetches a feed politely and parses its entries."""

import logging
from dataclasses import dataclass, field
from datetime import UTC, datetime

import feedparser
import httpx

from app.domain.article import ParsedArticle, canonical_url, clean_text, make_excerpt

log = logging.getLogger(__name__)


@dataclass(frozen=True)
class FetchResult:
    """What one fetch brought back: new entries, unchanged feed, or an error."""

    articles: list[ParsedArticle] = field(default_factory=list)
    not_modified: bool = False
    etag: str | None = None
    last_modified: str | None = None
    error: str | None = None
    # The outlet never answered: the network's fault, or a passing one. A refusal (403, 429) is an answer.
    unreachable: bool = False


def _entry_date(entry: feedparser.FeedParserDict) -> datetime | None:
    """Return the entry's publication date (or update date) in UTC, or None if missing or impossible."""
    parsed = entry.get("published_parsed") or entry.get("updated_parsed")
    try:
        return datetime(*parsed[:6], tzinfo=UTC) if parsed else None
    except ValueError:  # Such as "0000-00-00".
        return None


def parse_feed(content: bytes) -> list[ParsedArticle]:
    """Parse feed content into articles, skipping entries without title or usable link."""
    articles = []
    for entry in feedparser.parse(content).entries:
        link, title = entry.get("link"), clean_text(entry.get("title"))
        if not link or not title:
            continue
        try:
            url = canonical_url(link)
        except ValueError:  # Such as "https://[site_url]/a", a template the outlet left unfilled.
            log.warning("entry skipped, malformed link: %r", link[:200])
            continue
        articles.append(
            ParsedArticle(
                url=url,
                title=title,
                excerpt=make_excerpt(entry.get("summary")),
                published_at=_entry_date(entry),
            )
        )
    return articles


def _failure(error: Exception) -> FetchResult:
    """Return the outcome of a failed fetch, with the error on one short line."""
    first_line = str(error).splitlines()[0] if str(error) else ""
    text = f"{type(error).__name__}: {first_line}"[:500]
    return FetchResult(error=text, unreachable=isinstance(error, httpx.TransportError))


async def fetch_feed(
    client: httpx.AsyncClient, url: str, etag: str | None, last_modified: str | None
) -> FetchResult:
    """Download a feed with a conditional GET and parse it; never raises, a failure is in the result."""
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
        articles = parse_feed(response.content)
    except httpx.HTTPError as error:
        return _failure(error)
    except Exception as error:  # Feeds are fetched together: one must never stop the others.
        log.exception("unexpected failure on %s", url)
        return _failure(error)
    if not articles:
        return FetchResult(error="no usable entries")
    return FetchResult(
        articles=articles,
        etag=response.headers.get("etag"),
        last_modified=response.headers.get("last-modified"),
    )
