"""A small local page to label the cards; each answer is written at once to labels.csv.

The page never receives what the application decided: neither the groups nor the similarities.
Run it: `make grouping-label`, then http://localhost:8002. ARGS=--again asks a few cards a second time.
"""

import csv
import json
import sys
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

HERE = Path(__file__).parent
ANSWERS = {"same", "different", "unsure"}
SHOWN = ("title", "outlet", "at", "excerpt", "url")
COLUMNS = (
    "card period stratum stratum_articles event_size event_similarity article_id article_url article_title "
    "in_event other_event_size similarity other_id other_url other_title answer"
).split()
AGAIN_EVERY = 5


def shown(card: dict) -> dict:
    """Return what the page may show of a card: nothing that tells how the application grouped it."""
    return {
        "card": card["card"],
        "article": {key: card[key] for key in SHOWN},
        "others": [{key: other[key] for key in SHOWN} for other in card["others"]],
    }


def rows(card: dict, answers: list[str]) -> list[dict]:
    """Return the lines of the labels file for one card; no excerpt is kept."""
    if len(answers) != len(card["others"]) or not set(answers) <= ANSWERS:
        raise ValueError("one answer per article is needed")
    return [
        {
            "card": card["card"],
            "period": card["period"],
            "stratum": card["stratum"],
            "stratum_articles": card["stratum_articles"],
            "event_size": card["size"],
            "event_similarity": "" if card["similarity"] is None else round(card["similarity"], 4),
            "article_id": card["id"],
            "article_url": card["url"],
            "article_title": card["title"],
            "in_event": other["in_event"],
            "other_event_size": other["size"],
            "similarity": round(other["similarity"], 4),
            "other_id": other["id"],
            "other_url": other["url"],
            "other_title": other["title"],
            "answer": answer,
        }
        for other, answer in zip(card["others"], answers, strict=True)
    ]


class Labels:
    """The labels file: which cards are done, and how to add one."""

    def __init__(self, path: Path, cards: list[dict]) -> None:
        """Read what was already labelled, to go on from there."""
        self.path = path
        self.cards = {card["card"]: card for card in cards}
        self.done: set[str] = set()
        if path.exists():
            with path.open(newline="", encoding="utf-8") as f:
                self.done = {row["card"] for row in csv.DictReader(f)}

    def state(self) -> dict:
        """Return the progress and the next card, or none when all are done."""
        left = [card for name, card in self.cards.items() if name not in self.done]
        total = len(self.cards)
        return {"done": total - len(left), "total": total, "next": shown(left[0]) if left else None}

    def save(self, name: str, answers: list[str]) -> None:
        """Add the answers of one card at the end of the file."""
        if name in self.done:
            raise ValueError("this card is already labelled")
        lines = rows(self.cards[name], answers)
        new = not self.path.exists()
        with self.path.open("a", newline="", encoding="utf-8") as f:
            writer = csv.DictWriter(f, COLUMNS, lineterminator="\n")
            if new:
                writer.writeheader()
            writer.writerows(lines)
        self.done.add(name)


def handler(labels: Labels) -> type[BaseHTTPRequestHandler]:
    """Build the request handler of the page for one labels file."""

    class Handler(BaseHTTPRequestHandler):
        """Serves the page and its two calls."""

        def reply(self, status: int, body: bytes, content_type: str) -> None:
            """Send one answer."""
            self.send_response(status)
            self.send_header("Content-Type", f"{content_type}; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def do_GET(self) -> None:
            """Send the page, or the progress and the next card."""
            if self.path == "/state":
                self.reply(200, json.dumps(labels.state()).encode(), "application/json")
            elif self.path == "/":
                self.reply(200, (HERE / "page.html").read_bytes(), "text/html")
            else:
                self.reply(404, b"Not found", "text/plain")

        def do_POST(self) -> None:
            """Save the answers of one card, then send the next one."""
            try:
                sent = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
                labels.save(sent["card"], sent["answers"])
            except (ValueError, KeyError, TypeError) as error:
                self.reply(400, str(error).encode(), "text/plain")
                return
            self.reply(200, json.dumps(labels.state()).encode(), "application/json")

        def log_message(self, *args: object) -> None:
            """Keep the terminal quiet."""

    return Handler


def main() -> None:
    """Serve the page until Ctrl+C."""
    cards_file = HERE / "data" / "cards.json"
    if not cards_file.exists():
        raise SystemExit("No cards yet: make grouping-sample")
    cards = json.loads(cards_file.read_text(encoding="utf-8"))
    path = HERE / "labels.csv"
    if "--again" in sys.argv:
        cards, path = cards[::AGAIN_EVERY], HERE / "labels-again.csv"
    labels = Labels(path, cards)
    print(
        f"http://localhost:8002   {labels.state()['done']} of {len(cards)} cards done. Ctrl+C to stop.",
        flush=True,
    )
    HTTPServer(("0.0.0.0", 8002), handler(labels)).serve_forever()


if __name__ == "__main__":
    main()
