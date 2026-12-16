"""Clustering spike: can multilingual embeddings group French and English articles into events?

Commands (run inside Docker: `docker compose run --rm spike <command>`):
    fetch                 fetch every feed in feeds.csv and merge new articles into data/articles.json
    embed MODEL           compute missing embeddings for MODEL through Ollama (cached in data/)
    stats MODEL           print the nearest-neighbour similarity distribution, to pick thresholds
    cluster MODEL [T ...] cluster with each threshold T and write data/report-MODEL.md
"""

from __future__ import annotations

import asyncio
import csv
import html
import json
import os
import re
import sys
import time
from collections import Counter
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

import feedparser
import httpx
import numpy as np

DATA = Path("data")
ARTICLES = DATA / "articles.json"
OLLAMA_URL = os.environ.get("OLLAMA_URL", "http://localhost:11434")
USER_AGENT = "alteram-spike/0.1 (personal RSS reader)"
EXCERPT_CHARS = 300
WINDOW = timedelta(hours=72)
DUPLICATE_THRESHOLD = 0.95
TRACKING_PARAMS = re.compile(r"^(utm_|xtor|at_|fbclid|gclid|ref$|cmp$|ito$)")


# ---------- fetch ----------


@dataclass
class Feed:
    """One RSS/Atom feed from feeds.csv, with its metadata."""

    name: str
    url: str
    country: str
    language: str
    media_type: str


def load_feeds() -> list[Feed]:
    """Read the list of feeds from feeds.csv."""
    with open("feeds.csv", newline="", encoding="utf-8") as f:
        return [Feed(**row) for row in csv.DictReader(f)]


def canonical_url(url: str) -> str:
    """Return the URL without fragment, tracking parameters or trailing slash."""
    parts = urlsplit(url.strip())
    query = [(k, v) for k, v in parse_qsl(parts.query) if not TRACKING_PARAMS.match(k.lower())]
    path = parts.path.rstrip("/") or "/"
    return urlunsplit((parts.scheme.lower(), parts.netloc.lower(), path, urlencode(query), ""))


def clean_text(raw: str) -> str:
    """Strip HTML tags and entities, collapse whitespace."""
    text = html.unescape(re.sub(r"<[^>]+>", " ", raw or ""))
    return re.sub(r"\s+", " ", text).strip()


def entry_date(entry: feedparser.FeedParserDict) -> str | None:
    """Return the entry's publication date (or update date) as an ISO UTC string, if any."""
    parsed = entry.get("published_parsed") or entry.get("updated_parsed")
    if not parsed:
        return None
    return datetime(*parsed[:6], tzinfo=timezone.utc).isoformat()


async def fetch_feed(client: httpx.AsyncClient, feed: Feed) -> tuple[Feed, list[dict], str | None]:
    """Download and parse one feed; return its articles, or an error message."""
    try:
        response = await client.get(feed.url)
        response.raise_for_status()
    except httpx.HTTPError as error:
        return feed, [], f"{type(error).__name__}: {error}"
    parsed = feedparser.parse(response.content)
    now = datetime.now(timezone.utc).isoformat()
    articles = []
    for entry in parsed.entries:
        link, title = entry.get("link"), clean_text(entry.get("title", ""))
        if not link or not title:
            continue
        articles.append(
            {
                "url": canonical_url(link),
                "title": title,
                "excerpt": clean_text(entry.get("summary", ""))[:EXCERPT_CHARS],
                "published_at": entry_date(entry),
                "first_seen_at": now,
                "source": feed.name,
                "country": feed.country,
                "language": feed.language,
            }
        )
    if not articles:
        return feed, [], f"no entries (bozo={parsed.bozo})"
    return feed, articles, None


def load_articles() -> list[dict]:
    """Load the articles collected so far."""
    return json.loads(ARTICLES.read_text(encoding="utf-8")) if ARTICLES.exists() else []


def cmd_fetch() -> None:
    """Fetch every feed and merge new articles into data/articles.json (existing ones are kept as is)."""
    DATA.mkdir(exist_ok=True)
    feeds = load_feeds()

    async def run() -> list[tuple[Feed, list[dict], str | None]]:
        """Fetch all feeds concurrently."""
        headers = {"User-Agent": USER_AGENT}
        async with httpx.AsyncClient(headers=headers, timeout=20, follow_redirects=True) as client:
            return await asyncio.gather(*(fetch_feed(client, feed) for feed in feeds))

    known = {a["url"]: a for a in load_articles()}
    added = 0
    for feed, articles, error in asyncio.run(run()):
        new = [a for a in articles if a["url"] not in known]
        for article in new:
            known[article["url"]] = article
        added += len(new)
        status = f"ERROR {error}" if error else f"{len(articles):3d} items, {len(new):3d} new"
        print(f"{feed.name:28s} {status}")
    ARTICLES.write_text(json.dumps(list(known.values()), ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"\n{added} new articles, {len(known)} in total")


# ---------- embed ----------


def embedding_paths(model: str) -> tuple[Path, Path]:
    """Return the cache files (vectors, matching URLs) for a model."""
    slug = re.sub(r"[^a-zA-Z0-9]+", "-", model)
    return DATA / f"emb-{slug}.npy", DATA / f"emb-{slug}.json"


def article_text(article: dict) -> str:
    """Return the text that gets embedded: title, then excerpt."""
    return f"{article['title']}. {article['excerpt']}".strip()


def load_embeddings(model: str) -> dict[str, np.ndarray]:
    """Load the cached, normalised embeddings of a model, keyed by article URL."""
    vectors_path, urls_path = embedding_paths(model)
    if not vectors_path.exists():
        return {}
    urls = json.loads(urls_path.read_text())
    return dict(zip(urls, np.load(vectors_path), strict=True))


def cmd_embed(model: str) -> None:
    """Compute the missing embeddings of a model through Ollama and cache them."""
    cache = load_embeddings(model)
    todo = [a for a in load_articles() if a["url"] not in cache]
    print(f"{len(cache)} cached, {len(todo)} to embed with {model}")
    started = time.monotonic()
    with httpx.Client(timeout=600) as client:
        for i in range(0, len(todo), 32):
            batch = todo[i : i + 32]
            response = client.post(
                f"{OLLAMA_URL}/api/embed",
                json={"model": model, "input": [article_text(a) for a in batch]},
            )
            response.raise_for_status()
            for article, vector in zip(batch, response.json()["embeddings"], strict=True):
                v = np.asarray(vector, dtype=np.float32)
                cache[article["url"]] = v / np.linalg.norm(v)
            print(f"  {min(i + 32, len(todo))}/{len(todo)}", flush=True)
    vectors_path, urls_path = embedding_paths(model)
    urls = list(cache)
    np.save(vectors_path, np.stack([cache[u] for u in urls]) if urls else np.empty((0, 0)))
    urls_path.write_text(json.dumps(urls))
    elapsed = time.monotonic() - started
    print(f"done in {elapsed:.0f} s ({elapsed / max(len(todo), 1) * 1000:.0f} ms per article)")


# ---------- cluster ----------


def article_time(article: dict) -> datetime:
    """Return the best known time of an article: publication date, else first seen."""
    return datetime.fromisoformat(article["published_at"] or article["first_seen_at"])


def embedded_articles(model: str) -> tuple[list[dict], np.ndarray]:
    """Return the articles that have an embedding for the model, in time order, with their vectors."""
    cache = load_embeddings(model)
    articles = sorted((a for a in load_articles() if a["url"] in cache), key=article_time)
    if not articles:
        sys.exit(f"no embeddings for {model}: run `embed {model}` first")
    return articles, np.stack([cache[a["url"]] for a in articles])


def cmd_stats(model: str) -> None:
    """Print the distribution of each article's best similarity with an article from another source."""
    articles, vectors = embedded_articles(model)
    sims = vectors @ vectors.T
    sources = np.array([a["source"] for a in articles])
    sims[sources[:, None] == sources[None, :]] = -1  # ignore same-source pairs
    best = sims.max(axis=1)
    print(f"{len(articles)} articles; best similarity with another source, percentiles:")
    for p in (10, 25, 50, 75, 90, 95, 99):
        print(f"  p{p:<3d} {np.percentile(best, p):.3f}")


@dataclass
class Cluster:
    """A group of articles believed to cover the same event."""

    members: list[int] = field(default_factory=list)
    total: np.ndarray | None = None
    last_time: datetime | None = None

    def centroid(self) -> np.ndarray:
        """Return the normalised mean vector of the members."""
        return self.total / np.linalg.norm(self.total)


def cluster(articles: list[dict], vectors: np.ndarray, threshold: float) -> list[Cluster]:
    """Group articles incrementally, in time order: join the closest recent cluster above threshold, else start one."""
    clusters: list[Cluster] = []
    for i, article in enumerate(articles):
        moment = article_time(article)
        recent = [c for c in clusters if moment - c.last_time <= WINDOW]
        best, best_sim = None, threshold
        if recent:
            sims = np.stack([c.centroid() for c in recent]) @ vectors[i]
            j = int(np.argmax(sims))
            if sims[j] >= best_sim:
                best = recent[j]
        if best is None:
            best = Cluster(total=np.zeros_like(vectors[i]))
            clusters.append(best)
        best.members.append(i)
        best.total = best.total + vectors[i]
        best.last_time = max(best.last_time or moment, moment)
    return clusters


def count_duplicates(cluster_: Cluster, articles: list[dict], vectors: np.ndarray) -> int:
    """Count members that are near copies of an earlier member from another source (likely wire copies)."""
    duplicates = 0
    for k, i in enumerate(cluster_.members):
        for j in cluster_.members[:k]:
            same_source = articles[i]["source"] == articles[j]["source"]
            if not same_source and float(vectors[i] @ vectors[j]) >= DUPLICATE_THRESHOLD:
                duplicates += 1
                break
    return duplicates


def summarise(clusters: list[Cluster], articles: list[dict]) -> dict[str, int]:
    """Compute the headline numbers for one clustering run."""
    sources = [{articles[i]["source"] for i in c.members} for c in clusters]
    languages = [{articles[i]["language"] for i in c.members} for c in clusters]
    return {
        "clusters": len(clusters),
        "singletons": sum(len(c.members) == 1 for c in clusters),
        "multi-source": sum(len(s) >= 2 for s in sources),
        "5+ sources": sum(len(s) >= 5 for s in sources),
        "FR+EN": sum(len(lang) == 2 for lang in languages),
        "largest": max(len(c.members) for c in clusters),
    }


def describe(clusters: list[Cluster], articles: list[dict], vectors: np.ndarray, top: int) -> list[str]:
    """Return markdown lines describing the clusters covered by the most sources."""
    ranked = sorted(clusters, key=lambda c: len({articles[i]["source"] for i in c.members}), reverse=True)
    lines = []
    for n, c in enumerate(ranked[:top], 1):
        members = [articles[i] for i in c.members]
        sources = Counter(a["source"] for a in members)
        langs = "+".join(sorted({a["language"] for a in members}))
        dupes = count_duplicates(c, articles, vectors)
        lines.append(
            f"\n**{n}. {len(sources)} sources, {len(members)} articles, {langs}, {dupes} near copies**\n"
        )
        for a in members[:12]:
            lines.append(f"- `{a['language']}` {a['source']}: {a['title']}")
        if len(members) > 12:
            lines.append(f"- … {len(members) - 12} more")
    return lines


def cmd_cluster(model: str, thresholds: list[float]) -> None:
    """Cluster with each threshold, print a summary table and write a detailed markdown report."""
    articles, vectors = embedded_articles(model)
    runs = {t: cluster(articles, vectors, t) for t in thresholds}
    header = ["threshold", *summarise(next(iter(runs.values())), articles)]
    table = ["| " + " | ".join(header) + " |", "|" + "---|" * len(header)]
    for t, clusters in runs.items():
        table.append("| " + " | ".join([f"{t:.2f}", *map(str, summarise(clusters, articles).values())]) + " |")
    print("\n".join(table))
    report = [f"# Clustering report: {model}", "", f"{len(articles)} articles, window {WINDOW}.", "", *table]
    for t, clusters in runs.items():
        report += ["", f"## Threshold {t:.2f}: top clusters by number of sources"]
        report += describe(clusters, articles, vectors, top=15)
    path = DATA / f"report-{embedding_paths(model)[0].stem.removeprefix('emb-')}.md"
    path.write_text("\n".join(report) + "\n", encoding="utf-8")
    print(f"\nreport written to {path}")


def main() -> None:
    """Dispatch the command given on the command line."""
    args = sys.argv[1:]
    if args[:1] == ["fetch"]:
        cmd_fetch()
    elif len(args) == 2 and args[0] == "embed":
        cmd_embed(args[1])
    elif len(args) == 2 and args[0] == "stats":
        cmd_stats(args[1])
    elif len(args) >= 2 and args[0] == "cluster":
        cmd_cluster(args[1], [float(t) for t in args[2:]] or [0.6, 0.7, 0.8])
    else:
        sys.exit(__doc__)


if __name__ == "__main__":
    main()
