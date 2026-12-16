from app.domain.article import EXCERPT_CHARS, canonical_url, clean_text, make_excerpt


def test_canonical_url_drops_tracking_fragment_and_trailing_slash():
    url = "HTTPS://Www.Example.com/news/story/?utm_source=rss&id=4&xtor=RSS-1#comments"
    assert canonical_url(url) == "https://www.example.com/news/story?id=4"


def test_canonical_url_keeps_root_path():
    assert canonical_url("https://example.com/") == "https://example.com/"


def test_clean_text_strips_html_and_entities():
    assert clean_text("<p>Le  <b>PSG</b>&nbsp;gagne &amp; fête</p>\n") == "Le PSG gagne & fête"


def test_make_excerpt_never_exceeds_the_limit():
    excerpt = make_excerpt("word " * 200)
    assert len(excerpt) <= EXCERPT_CHARS
    assert excerpt.endswith("…")


def test_make_excerpt_keeps_short_text_whole():
    assert make_excerpt("Short summary.") == "Short summary."
