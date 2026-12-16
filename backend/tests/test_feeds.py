import asyncio

import httpx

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
