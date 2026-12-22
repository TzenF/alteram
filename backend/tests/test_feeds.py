import asyncio

import httpx
import pytest

from app.adapters import feeds
from app.adapters.feeds import fetch_feed, parse_feed

RSS = b"""<?xml version="1.0"?>
<rss version="2.0"><channel><title>Test</title>
  <item>
    <title>Two peacekeepers killed</title>
    <link>https://example.com/a?utm_medium=rss</link>
    <description>&lt;p&gt;Short summary.&lt;/p&gt;</description>
    <pubDate>Tue, 15 Dec 2026 08:30:00 +0100</pubDate>
  </item>
  <item><title>No link, skipped</title></item>
</channel></rss>"""


def fetch(handler, etag=None, last_modified=None):
    async def run():
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            return await fetch_feed(client, "https://example.com/rss", etag, last_modified)

    return asyncio.run(run())


def test_parse_feed_reads_entries_and_skips_incomplete_ones():
    [article] = parse_feed(RSS)
    assert article.url == "https://example.com/a"
    assert article.title == "Two peacekeepers killed"
    assert article.excerpt == "Short summary."
    assert article.published_at.isoformat() == "2026-12-15T07:30:00+00:00"


def test_fetch_feed_returns_articles_and_cache_validators():
    result = fetch(lambda request: httpx.Response(200, content=RSS, headers={"ETag": '"v1"'}))
    assert len(result.articles) == 1
    assert result.etag == '"v1"'
    assert result.error is None


def test_fetch_feed_sends_validators_and_handles_not_modified():
    seen = {}

    def handler(request):
        seen.update(request.headers)
        return httpx.Response(304)

    result = fetch(handler, etag='"v1"', last_modified="Tue, 15 Dec 2026 08:00:00 GMT")
    assert seen["if-none-match"] == '"v1"'
    assert seen["if-modified-since"] == "Tue, 15 Dec 2026 08:00:00 GMT"
    assert result.not_modified and result.etag == '"v1"'


def test_fetch_feed_reports_http_errors():
    result = fetch(lambda request: httpx.Response(403))
    assert result.error and "403" in result.error
    assert result.articles == []


def item(title: str, link: str, date: str = "Tue, 15 Dec 2026 08:30:00 GMT") -> str:
    """Build one RSS item."""
    return f"<item><title>{title}</title><link>{link}</link><pubDate>{date}</pubDate></item>"


def channel(*items: str) -> bytes:
    """Build an RSS document from its items."""
    return f'<?xml version="1.0"?><rss version="2.0"><channel>{"".join(items)}</channel></rss>'.encode()


def test_an_entry_with_a_malformed_link_is_skipped_alone():
    content = channel(item("Bad", "https://[site_url]/a"), item("Good", "https://example.com/b"))
    assert [a.title for a in parse_feed(content)] == ["Good"]


@pytest.mark.parametrize("date", ["0000-00-00", "0000-00-00T00:00:00Z"])
def test_an_entry_with_an_impossible_date_is_kept_without_date(date):
    [article] = parse_feed(channel(item("Undated", "https://example.com/a", date)))
    assert article.title == "Undated"
    assert article.published_at is None


def test_nul_characters_are_removed(monkeypatch):
    entry = {"link": "https://example.com/a\x00b", "title": "Two\x00words", "summary": "Sum\x00mary"}
    monkeypatch.setattr(
        feeds.feedparser, "parse", lambda content: feeds.feedparser.FeedParserDict(entries=[entry])
    )
    [article] = parse_feed(b"")
    assert "\x00" not in article.url + article.title + article.excerpt


def test_fetch_feed_reports_an_unexpected_failure_instead_of_raising(monkeypatch):
    def broken(content):
        raise RuntimeError("parser bug")

    monkeypatch.setattr(feeds, "parse_feed", broken)
    result = fetch(lambda request: httpx.Response(200, content=RSS))
    assert result.error == "RuntimeError: parser bug"
