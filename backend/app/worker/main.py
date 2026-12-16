"""Worker: runs the ingestion pipeline in a loop (python -m app.worker.main)."""

import asyncio
import logging

import httpx

from app.adapters import ollama
from app.adapters.db import connect
from app.config import settings
from app.services.pipeline import cluster_pending, embed_pending, fetch_due_sources

log = logging.getLogger("worker")
PAUSE_SECONDS = 60


async def run_once(client: httpx.AsyncClient) -> None:
    """Run one round: fetch due feeds, then embed and group whatever is pending."""
    with connect() as conn:
        summary = await fetch_due_sources(conn, client)
        if summary.fetched or summary.not_modified or summary.failed:
            log.info("fetch: %s", summary)
        try:
            embedded = embed_pending(conn, ollama.embed)
        except Exception:  # Ollama down or model missing: articles stay pending, ingestion goes on.
            log.exception("embedding failed, will retry next round")
            embedded = 0
        attached = cluster_pending(conn)
        if embedded or attached:
            log.info("embedded %d, attached %d to events", embedded, attached)


async def main() -> None:
    """Loop forever, one round per minute; a failing round is logged and the next one runs anyway."""
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
    headers = {"User-Agent": settings.user_agent}
    async with httpx.AsyncClient(headers=headers, timeout=20, follow_redirects=True) as client:
        while True:
            try:
                await run_once(client)
            except Exception:
                log.exception("round failed")
            await asyncio.sleep(PAUSE_SECONDS)


if __name__ == "__main__":
    asyncio.run(main())
