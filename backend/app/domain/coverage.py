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


# Outlets this close to the earliest are first together: feeds are read every 15 minutes, and clocks differ.
TIE_MINUTES = 15
# Beyond this lead, the earliest article is more likely an older one that joined the event than a scoop.
MAX_LEAD_MINUTES = 24 * 60


def first_sources(coverage: list[SourceCoverage]) -> list[str]:
    """Name who was first among sources in order of publication; nobody when alone or far ahead."""
    if len(coverage) < 2 or coverage[1].delay_minutes > MAX_LEAD_MINUTES:
        return []
    return [source.name for source in coverage if source.delay_minutes < TIE_MINUTES]


# An absent outlet with an article this close to the event, in another event, "ran a close story". Of 50 such
# articles read, 28 told the same story, 14 one next to it, 8 something else (spikes/README.md, 23/12/2026).
CLOSE_STORY = 0.75

# Headlines shown large on an event page, and how close to the event one must be to be shown. Below 0.75, what
# comes out is off topic ("CBS Evening News"); tried on 14 events on 18/12/2026.
HEADLINE_COUNT = 3
HEADLINE_MIN_RELEVANCE = 0.75


def contrasting_headlines(relevance: dict[Any, float], similarity: dict[tuple[Any, Any], float]) -> list[Any]:
    """Pick the first relevant headline, then those furthest in meaning from the ones already picked."""
    # relevance: each article's similarity with its event, earliest first; similarity: that of each pair.
    candidates = [a for a, score in relevance.items() if score >= HEADLINE_MIN_RELEVANCE]
    candidates = candidates or list(relevance)[:1]
    picked = candidates[:1]
    while len(picked) < min(HEADLINE_COUNT, len(candidates)):
        left = [a for a in candidates if a not in picked]
        picked.append(min(left, key=lambda a: max(similarity[a, p] for p in picked)))
    return picked


def two_headlines(articles: list[dict]) -> list[dict]:
    """Return an event's first headline, then the first in another language (or else by another outlet)."""
    if not articles:
        return []
    first = articles[0]
    others = [a for a in articles if a["source_id"] != first["source_id"]]
    second = next((a for a in others if a["language"] != first["language"]), others[0] if others else None)
    return [
        {"title": a["title"], "source_name": a["source_name"], "language": a["language"]}
        for a in (first, second)
        if a
    ]
