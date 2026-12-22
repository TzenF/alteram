"""Checks the labelling page's data: nothing given away, nothing lost, nothing accepted twice."""

import json

import pytest

from label import Labels
from score import load_cards


def cards() -> list[dict]:
    """Two cards as sample.py writes them."""
    article = {
        "url": "https://a.example/1",
        "title": "Plan",
        "excerpt": "Text",
        "outlet": "A",
        "at": "2026-12-18",
    }
    others = [
        {**article, "id": "o1", "in_event": 1, "size": 7, "similarity": 0.8123456},
        {**article, "id": "o2", "in_event": 0, "size": 4, "similarity": 0.7},
    ]
    facts = {
        "period": "tune",
        "stratum": "front",
        "stratum_articles": 90,
        "size": 7,
        "similarity": 0.66,
        "event_id": "e",
    }
    return [{**article, **facts, "id": f"a{n}", "card": f"c{n}", "others": others} for n in (1, 2)]


def test_the_page_does_not_learn_what_the_application_decided(tmp_path):
    sent = json.dumps(Labels(tmp_path / "labels.csv", cards()).state())
    for secret in ("in_event", "similarity", "size", "event_id", "stratum", "period"):
        assert secret not in sent


def test_answers_are_kept_and_labelling_goes_on_where_it_stopped(tmp_path):
    path = tmp_path / "labels.csv"
    Labels(path, cards()).save("c1", ["same", "different"])
    state = Labels(path, cards()).state()
    assert (state["done"], state["total"], state["next"]["card"]) == (1, 2, "c2")
    assert "Text" not in path.read_text()  # no excerpt in the repository
    (card,) = load_cards(path)
    assert (card.members, card.outside) == ([True], [(0.7, 4, False)])


@pytest.mark.parametrize("answers", [["same"], ["same", "maybe"], ["same", "same", "same"]])
def test_wrong_answers_are_refused(tmp_path, answers):
    labels = Labels(tmp_path / "labels.csv", cards())
    with pytest.raises(ValueError):
        labels.save("c1", answers)
    assert labels.state()["done"] == 0


def test_a_card_is_not_labelled_twice(tmp_path):
    labels = Labels(tmp_path / "labels.csv", cards())
    labels.save("c1", ["same", "same"])
    with pytest.raises(ValueError):
        labels.save("c1", ["different", "same"])
