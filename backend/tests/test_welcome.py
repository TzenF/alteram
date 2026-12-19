from tests.factories import add_source


def test_visitors_see_the_most_covered_story_and_who_had_nothing(visitor, world):
    add_source(world, "dw", country="DE")
    welcome = visitor.get("/api/welcome").json()
    assert (welcome["outlet_count"], welcome["country_count"], welcome["article_count"]) == (4, 4, 6)
    story = welcome["story"]
    assert "Syri" in story["title"]
    assert (story["source_count"], story["expected_count"]) == (3, 4)
    assert [m["name"] for m in story["missing"]] == ["dw"]
    assert [(h["source_name"], h["language"]) for h in story["headlines"]] == [("bbc", "en"), ("rfi", "fr")]


def test_visitors_see_no_story_when_none_is_shared_by_several_outlets(visitor):
    welcome = visitor.get("/api/welcome").json()
    assert welcome == {"story": None, "outlet_count": 0, "country_count": 0, "article_count": 0}
