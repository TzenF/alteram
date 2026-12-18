"""Pure rules for the reading bubble: diversity, shares compared with what was available, top outlets."""

import math
from dataclasses import dataclass


@dataclass(frozen=True)
class Share:
    """One value of a dimension (a country, a category…): its share of readings and of available articles."""

    key: str
    read_share: float
    available_share: float
    readings: float


@dataclass(frozen=True)
class OutletReading:
    """How often one outlet was read, and its share of all readings."""

    name: str
    readings: int
    share: float


def diversity(readings_per_outlet: list[int], followed_outlets: int) -> float | None:
    """Return the entropy of readings per outlet divided by ln(followed outlets), or None without readings."""
    total = sum(readings_per_outlet)
    if total == 0 or followed_outlets < 2:
        return None
    entropy = -sum(n / total * math.log(n / total) for n in readings_per_outlet if n > 0)
    return min(entropy / math.log(followed_outlets), 1.0)


def compare(read: dict[str, float], available: dict[str, float]) -> list[Share]:
    """Return every value's share of readings and of available articles, most available first."""
    read_total, available_total = sum(read.values()), sum(available.values())
    shares = [
        Share(
            key=key,
            read_share=read.get(key, 0) / read_total if read_total else 0.0,
            available_share=available.get(key, 0) / available_total if available_total else 0.0,
            readings=read.get(key, 0),
        )
        for key in read.keys() | available.keys()
    ]
    return sorted(shares, key=lambda s: (-s.available_share, -s.read_share, s.key))


def top_outlets(readings_per_outlet: dict[str, int], limit: int = 5) -> list[OutletReading]:
    """Return the most read outlets with their share of all readings."""
    total = sum(readings_per_outlet.values())
    ranked = sorted(readings_per_outlet.items(), key=lambda item: (-item[1], item[0]))[:limit]
    return [OutletReading(name=name, readings=n, share=n / total) for name, n in ranked]


def split_outlets(readings_per_outlet: dict[str, int], followed: list[str]) -> tuple[list[str], list[str]]:
    """Split the followed outlets into those opened, most read first, and those not opened."""
    opened = [name for name in followed if readings_per_outlet.get(name)]
    not_opened = [name for name in followed if not readings_per_outlet.get(name)]
    return sorted(opened, key=lambda name: -readings_per_outlet[name]), not_opened
