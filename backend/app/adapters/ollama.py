"""Ollama adapter: computes text embeddings."""

import httpx

from app.config import settings


def embed(texts: list[str], model: str | None = None, url: str | None = None) -> list[list[float]]:
    """Return one embedding per text, in the same order."""
    response = httpx.post(
        f"{url or settings.ollama_url}/api/embed",
        json={"model": model or settings.embedding_model, "input": texts},
        timeout=600,
    )
    response.raise_for_status()
    return response.json()["embeddings"]
