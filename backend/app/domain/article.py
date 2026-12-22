"""Pure rules about articles: canonical URLs, clean text, short excerpts."""

import html
import re
from dataclasses import dataclass
from datetime import datetime
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

EXCERPT_CHARS = 300
_TRACKING_PARAMS = re.compile(r"^(utm_|xtor|at_|fbclid|gclid|ref$|cmp$|ito$)")


@dataclass(frozen=True)
class ParsedArticle:
    """An article read from a feed, before it is stored."""

    url: str
    title: str
    excerpt: str
    published_at: datetime | None


def canonical_url(url: str) -> str:
    """Return the URL without fragment, tracking parameters or trailing slash, with a lowercase host."""
    parts = urlsplit(url.replace("\x00", "").strip())
    query = [(k, v) for k, v in parse_qsl(parts.query) if not _TRACKING_PARAMS.match(k.lower())]
    path = parts.path.rstrip("/") or "/"
    return urlunsplit((parts.scheme.lower(), parts.netloc.lower(), path, urlencode(query), ""))


def clean_text(raw: str | None) -> str:
    """Strip HTML tags, entities and NUL characters (PostgreSQL refuses them), and collapse whitespace."""
    text = html.unescape(re.sub(r"<[^>]+>", " ", raw or ""))
    return re.sub(r"[\s\x00]+", " ", text).strip()


def make_excerpt(raw: str | None) -> str:
    """Return a clean excerpt short enough to be stored (never the full text)."""
    text = clean_text(raw)
    if len(text) <= EXCERPT_CHARS:
        return text
    return text[: EXCERPT_CHARS - 1].rstrip() + "…"


def embedding_text(title: str, excerpt: str) -> str:
    """Return the text that represents an article for embeddings: title, then excerpt."""
    return f"{title}. {excerpt}".strip()
