from app.domain.article import EXCERPT_CHARS, canonical_url, clean_text, make_excerpt
from app.domain.coverage import contrasting_headlines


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


def symmetric(scores: dict[tuple[str, str], float]) -> dict[tuple[str, str], float]:
    """Return the pair scores readable in both orders."""
    return scores | {(b, a): score for (a, b), score in scores.items()}


def test_contrasting_headlines_start_with_the_first_then_go_furthest():
    relevance = {"first": 0.9, "same": 0.9, "far": 0.8, "farther": 0.8}
    pairs = {("first", "same"): 0.95, ("first", "far"): 0.7, ("first", "farther"): 0.6}
    pairs |= {("same", "far"): 0.7, ("same", "farther"): 0.6, ("far", "farther"): 0.65}
    assert contrasting_headlines(relevance, symmetric(pairs)) == ["first", "farther", "far"]


def test_contrasting_headlines_leave_out_what_is_off_topic():
    relevance = {"bulletin": 0.7, "story": 0.9}
    assert contrasting_headlines(relevance, symmetric({("bulletin", "story"): 0.5})) == ["story"]


def test_contrasting_headlines_keep_the_first_when_none_is_close():
    assert contrasting_headlines({"a": 0.6, "b": 0.5}, symmetric({("a", "b"): 0.4})) == ["a"]
