"""Pure rules about how sources covered an event."""

from dataclasses import dataclass, field
from datetime import datetime
from typing import Any


@dataclass
class SourceCoverage:
    """One source's articles in an event, and how long after the first publisher it arrived."""

    source_id: Any
    name: str
    country: str
    language: str
    media_type: str
    first_published_at: datetime
    delay_minutes: int
    articles: list[dict] = field(default_factory=list)


def coverage_by_source(articles: list[dict], started_at: datetime) -> list[SourceCoverage]:
    """Group an event's articles (earliest first) by source, in the order each source first covered it."""
    by_source: dict[Any, SourceCoverage] = {}
    for article in articles:
        coverage = by_source.get(article["source_id"])
        if coverage is None:
            delay = article["published_at"] - started_at
            coverage = SourceCoverage(
                source_id=article["source_id"],
                name=article["source_name"],
                country=article["country"],
                language=article["language"],
                media_type=article["media_type"],
                first_published_at=article["published_at"],
                delay_minutes=int(delay.total_seconds() // 60),
            )
            by_source[article["source_id"]] = coverage
        coverage.articles.append(article)
    return list(by_source.values())
