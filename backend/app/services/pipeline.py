"""Ingestion pipeline: fetch due feeds, embed new articles, attach them to events."""

import asyncio
import logging
from collections.abc import Callable
from dataclasses import dataclass

import httpx
import psycopg

from app.adapters import articles as article_repo
from app.adapters import sources as source_repo
from app.adapters.feeds import FetchResult, fetch_feed
from app.config import settings
from app.domain.article import embedding_text

log = logging.getLogger(__name__)

# How long the network has to come back before the feeds that did not answer are asked again, once. Most
# failures come from the host waking up: 15.5 % of the feeds then, 2.5 % otherwise (docs/architecture.md).
RETRY_PAUSE_SECONDS = 30

Embedder = Callable[[list[str]], list[list[float]]]


@dataclass
class FetchSummary:
    """Counts from one round of fetching."""

    fetched: int = 0
    not_modified: int = 0
    failed: int = 0
    new_articles: int = 0


async def _fetch_all(client: httpx.AsyncClient, feeds: list[source_repo.Feed]) -> list[FetchResult]:
    """Fetch these feeds together."""
    return await asyncio.gather(*(fetch_feed(client, f.url, f.etag, f.last_modified) for f in feeds))


async def _fetch_twice(client: httpx.AsyncClient, feeds: list[source_repo.Feed]) -> list[FetchResult]:
    """Fetch these feeds, then once more those that did not answer."""
    results = await _fetch_all(client, feeds)
    silent = [i for i, result in enumerate(results) if result.unreachable]
    if silent:
        await asyncio.sleep(RETRY_PAUSE_SECONDS)
        for i, result in zip(silent, await _fetch_all(client, [feeds[i] for i in silent]), strict=True):
            results[i] = result
        back = sum(not results[i].unreachable for i in silent)
        log.info("second try: %d of %d feeds answered", back, len(silent))
    return results


async def fetch_due_feeds(conn: psycopg.Connection, client: httpx.AsyncClient) -> FetchSummary:
    """Fetch every due feed concurrently, store new articles and each feed's fetch state."""
    due = source_repo.due_feeds(conn, settings.fetch_interval)
    results = await _fetch_twice(client, due)
    summary = FetchSummary()
    for feed, result in zip(due, results, strict=True):
        error = result.error
        added = 0
        if not error and not result.not_modified:
            try:
                with conn.transaction():
                    added = article_repo.insert_articles(conn, feed, result.articles)
            except Exception as failure:  # This feed's articles are undone, the next feeds are still stored.
                log.exception("could not store the articles of %s", feed.url)
                error = f"{type(failure).__name__}: could not store the articles"
        if error:
            summary.failed += 1
            log.warning("fetch failed for %s (%s): %s", feed.name, feed.url, error)
        elif result.not_modified:
            summary.not_modified += 1
        else:
            summary.fetched += 1
            summary.new_articles += added
        source_repo.record_fetch(
            conn, feed.id, etag=result.etag, last_modified=result.last_modified, error=error
        )
        conn.commit()
    return summary


def embed_pending(conn: psycopg.Connection, embed: Embedder, batch_size: int = 32) -> int:
    """Compute the missing embeddings batch by batch; return how many were computed."""
    done = 0
    while batch := article_repo.articles_without_embedding(conn, settings.embedding_model, batch_size):
        vectors = embed([embedding_text(a["title"], a["excerpt"]) for a in batch])
        article_repo.save_embeddings(
            conn, settings.embedding_model, {a["id"]: v for a, v in zip(batch, vectors, strict=True)}
        )
        conn.commit()
        done += len(batch)
    return done


def cluster_pending(conn: psycopg.Connection, batch_size: int = 200) -> int:
    """Attach every embedded article without an event, oldest first; return how many were attached."""
    done = 0
    while ids := article_repo.unclustered_articles(conn, settings.embedding_model, batch_size):
        for article_id in ids:
            article_repo.attach_to_event(
                conn,
                article_id,
                settings.embedding_model,
                settings.event_threshold,
                settings.event_cohesion,
                settings.event_window,
            )
            conn.commit()
        done += len(ids)
    return done
