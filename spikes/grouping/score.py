"""Prints the quality of the grouping from the labels: B-cubed precision, recall and F1.

B-cubed asks the same two questions of one article after another, then averages:
    precision   of the articles in its event, how many tell its story?
    recall      of the articles telling its story, how many are in its event?

Run it: `make grouping-score` (add ARGS=--final for the period kept for the last check).
"""

import csv
import random
import sys
from collections import defaultdict
from dataclasses import dataclass, field
from pathlib import Path

HERE = Path(__file__).parent
DRAWS = 2000


@dataclass
class Card:
    """One article, what was judged in its event, and the closest article of a few other events."""

    id: str
    period: str
    stratum: str
    weight: int  # articles of the period in this stratum
    size: int  # articles in its event, itself included
    similarity: float | None  # average similarity between the articles of its event
    members: list[bool] = field(default_factory=list)
    outside: list[tuple[float, int, bool]] = field(default_factory=list)  # similarity, event size, same story


def load_cards(path: Path) -> list[Card]:
    """Read the labels, one card per article judged, without the "can't tell" answers."""
    cards: dict[str, Card] = {}
    with path.open(newline="", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            card = cards.setdefault(
                row["card"],
                Card(
                    row["card"],
                    row["period"],
                    row["stratum"],
                    int(row["stratum_articles"]),
                    int(row["event_size"]),
                    float(row["event_similarity"]) if row["event_similarity"] else None,
                ),
            )
            if row["answer"] == "unsure":
                continue
            same = row["answer"] == "same"
            if row["in_event"] == "1":
                card.members.append(same)
            else:
                card.outside.append((float(row["similarity"]), int(row["other_event_size"]), same))
    return list(cards.values())


def same_in_event(card: Card) -> float | None:
    """Estimate how many articles of the event tell the story, or None when none could be judged."""
    if card.size == 1:
        return 1
    if not card.members:
        return None
    return 1 + (card.size - 1) * sum(card.members) / len(card.members)


def precision(card: Card) -> float | None:
    """Return the part of the event that tells the card's story."""
    found = same_in_event(card)
    return None if found is None else found / card.size


def recall(card: Card) -> float | None:
    """Return the part of the story that is in the event; another event on the same story counts whole."""
    found = same_in_event(card)
    if found is None:
        return None
    return found / (found + sum(size for _, size, same in card.outside if same))


def scores(cards: list[Card]) -> tuple[float, float, float]:
    """Return precision, recall and F1, each stratum counting for its share of the articles."""
    strata: dict[str, list[Card]] = defaultdict(list)
    for card in cards:
        if same_in_event(card) is not None:
            strata[card.stratum].append(card)
    total = sum(group[0].weight for group in strata.values())
    if not total:
        raise SystemExit("Nothing to score yet: label some cards first (make grouping-label).")

    def average(measure) -> float:
        """Average one measure over the strata."""
        return sum(g[0].weight * sum(measure(c) for c in g) / len(g) for g in strata.values()) / total

    p, r = average(precision), average(recall)
    return p, r, 2 * p * r / (p + r)


def interval(cards: list[Card], measure: int = 2) -> tuple[float, float]:
    """Return the 95 % interval of a score (F1 by default), by drawing the cards again within each stratum."""
    strata: dict[str, list[Card]] = defaultdict(list)
    for card in cards:
        if same_in_event(card) is not None:
            strata[card.stratum].append(card)
    draw = random.Random(7)
    values = sorted(
        scores([c for g in strata.values() for c in draw.choices(g, k=len(g))])[measure] for _ in range(DRAWS)
    )
    return values[int(DRAWS * 0.025)], values[int(DRAWS * 0.975)]


def bands(cards: list[Card], width: float = 0.05) -> list[tuple[float, int, int]]:
    """Return, per band of similarity, how many outside articles tell the same story, of how many read."""
    counts: dict[int, list[bool]] = defaultdict(list)
    for card in cards:
        for similarity, _, same in card.outside:
            counts[int(similarity / width + 1e-9)].append(same)
    return [(round(band * width, 2), sum(found), len(found)) for band, found in sorted(counts.items())]


def report(title: str, cards: list[Card]) -> None:
    """Print the scores of a list of cards, with their intervals."""
    print(f"\n{title}: {len(cards)} cards")
    for name, value, index in zip(("precision", "recall", "F1"), scores(cards), range(3), strict=True):
        low, high = interval(cards, index)
        print(f"  {name:<10}{value:5.0%}   (95 % interval: {low:.0%} to {high:.0%})")


def agreement(first: Path, second: Path) -> tuple[int, int]:
    """Return how many pairs got the same answer from two judges, and how many both judged."""
    answers = []
    for path in (first, second):
        with path.open(newline="", encoding="utf-8") as f:
            answers.append({(row["card"], row["other_id"]): row["answer"] for row in csv.DictReader(f)})
    twice = answers[0].keys() & answers[1].keys()
    return sum(answers[0][pair] == answers[1][pair] for pair in twice), len(twice)


def main() -> None:
    """Print every measure drawn from the labels."""
    labels, author = HERE / "labels-assistant.csv", HERE / "labels-author.csv"
    if not labels.exists():
        raise SystemExit("No labels yet: labels-assistant.csv is missing.")
    period = "final" if "--final" in sys.argv else "tune"
    cards = [c for c in load_cards(labels) if c.period == period]
    report(f"All articles, period '{period}'", cards)
    for stratum, name in (("front", "Events with 5 outlets or more"), ("rest", "Smaller events")):
        if group := [c for c in cards if c.stratum == stratum]:
            report(name, group)

    print("\nClosest articles of other events: same story, by similarity (Lot 4)")
    for start, same, read in bands(cards):
        print(f"  {start:.2f} to {start + 0.05:.2f}   {same:>3} of {read}")
    print("\nEvents by average similarity between their articles: part telling the story (Lot 2)")
    for card in sorted((c for c in cards if c.members and c.similarity), key=lambda c: c.similarity):
        print(f"  {card.similarity:.3f}   {precision(card):4.0%}   {card.size:>3} articles   {card.id}")
    if author.exists():
        same, read = agreement(labels, author)
        print(f"\nChecked by the author: same answer as the assistant for {same} of {read} pairs")


if __name__ == "__main__":
    main()
