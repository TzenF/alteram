"""Pure rules for the recommendations: the other side of what was read, and what is hardly read."""

import math
from collections.abc import Iterable
from dataclasses import dataclass
from typing import Any, Literal

from app.domain.bubble import MIN_EXPECTED, Share

# How close both articles must be to the story, and to each other, to be "the same story, told elsewhere".
# Checked by eye on 65 pairs on 19/12/2026: 57 tell the same story, 3 a neighbouring one, 5 something else.
MIN_RELEVANCE = 0.80
MIN_SIMILARITY = 0.65

# A country with fewer outlets than this is judged with the others like it: on its own it publishes too little
# to ever be judged (on 22/12/2026: France 48 outlets, the US 37, the UK 14, then 3 at most).
MIN_OUTLETS = 10
ELSEWHERE = "elsewhere"

# Not topics: front pages, and articles without a category.
NOT_TOPICS = {"none", "general"}

Kind = Literal["category", "country"]


@dataclass(frozen=True)
class BlindSpot:
    """A topic or a place that is hardly read: the readings counted, and those expected at random."""

    kind: Kind
    key: str
    readings: float
    expected: float


@dataclass(frozen=True)
class Threshold:
    """How many readings it takes to judge a topic or a place."""

    kind: Kind
    key: str
    readings: int


def other_sides(candidates: list[dict], limit: int) -> list[dict]:
    """Pick, for each story read, the article of an outlet never opened, each outlet once."""
    # candidates: one per story and outlet, last story read first. Another country first, then the furthest
    # from what was read, among the articles that are really about the story.
    stories: dict[Any, list[dict]] = {}
    for row in candidates:
        options = stories.setdefault(row["event_id"], [])
        relevance = min(row["relevance"], row["read_relevance"])
        if relevance >= MIN_RELEVANCE and row["similarity"] >= MIN_SIMILARITY:
            options.append(row)
    picked: list[dict] = []
    for options in stories.values():
        used = {row["source_name"] for row in picked}
        left = [row for row in options if row["source_name"] not in used]
        if left and len(picked) < limit:
            picked.append(
                min(left, key=lambda row: (row["country"] == row["read_country"], row["similarity"]))
            )
    return picked


def group_countries(profile: dict[str, float], outlets: dict[str, int]) -> dict[str, float]:
    """Add up the countries with few outlets under one key."""
    grouped: dict[str, float] = {}
    for country, weight in profile.items():
        key = country if outlets.get(country, 0) >= MIN_OUTLETS else ELSEWHERE
        grouped[key] = grouped.get(key, 0) + weight
    return grouped


def topics(shares: Iterable[Share], declined: set[str]) -> list[Share]:
    """Leave out what is not a topic, and the topics the reader does not want."""
    return [s for s in shares if s.key not in NOT_TOPICS | declined]


def blind_spots(shares: dict[Kind, list[Share]], limit: int) -> list[BlindSpot]:
    """Return the topics and places hardly read, the most readings missing first."""
    spots = [
        BlindSpot(kind, s.key, s.readings, s.expected)
        for kind, values in shares.items()
        for s in values
        if s.under_read
    ]
    return sorted(spots, key=lambda s: (s.readings - s.expected, s.key))[:limit]


def thresholds(shares: dict[Kind, list[Share]]) -> list[Threshold]:
    """Return how many readings it takes to judge each topic and place, the soonest first."""
    found = [
        Threshold(kind, s.key, math.ceil(MIN_EXPECTED / s.available_share))
        for kind, values in shares.items()
        for s in values
        if s.available_share > 0
    ]
    return sorted(found, key=lambda t: (t.readings, t.key))


def pick_stories(rows: list[dict], taken: set[Any], limit: int) -> list[dict]:
    """Take the first stories not proposed yet, each from a different outlet when the row names one."""
    picked: list[dict] = []
    outlets: set[str] = set()
    for row in rows:
        outlet = row.get("source_name")
        if len(picked) < limit and row["id"] not in taken and (outlet is None or outlet not in outlets):
            picked.append(row)
            taken.add(row["id"])
            outlets.add(outlet or "")
    return picked
