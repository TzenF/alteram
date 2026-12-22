"""Checks the scores on hand-made cards: a merged story, a split story, and answers left out."""

import pytest

from score import Card, bands, interval, load_cards, precision, recall, scores


def card(size=1, members=(), outside=(), period="tune", stratum="front", weight=1) -> Card:
    """Build one card; `outside` holds (similarity, size of the other event, same story)."""
    return Card("c", period, stratum, weight, size, 0.8, list(members), list(outside))


def test_a_right_event_scores_one():
    right = card(size=4, members=[True, True, True], outside=[(0.6, 3, False)])
    assert precision(right) == 1
    assert recall(right) == 1


def test_a_merged_story_lowers_precision_only():
    # 6 articles, half of the 4 others that were read tell the story: about 1 + 5 × 0.5 of 6.
    merged = card(size=6, members=[True, True, False, False])
    assert precision(merged) == pytest.approx(3.5 / 6)
    assert recall(merged) == 1


def test_a_split_story_lowers_recall_by_the_size_of_the_other_half():
    split = card(size=3, members=[True, True], outside=[(0.85, 6, True), (0.7, 9, False)])
    assert precision(split) == 1
    assert recall(split) == pytest.approx(3 / 9)


def test_an_event_whose_articles_could_not_be_judged_is_left_out():
    unknown = card(size=5, members=[])
    assert precision(unknown) is None
    assert recall(unknown) is None
    assert scores([unknown, card()]) == (1, 1, 1)


def test_strata_count_for_their_share_of_the_articles():
    wrong = card(size=2, members=[False], stratum="front", weight=1)
    right = [card(stratum="rest", weight=3)] * 5
    p, r, f1 = scores([wrong, *right])
    assert p == pytest.approx((0.5 * 1 + 1 * 3) / 4)
    assert r == 1
    assert f1 == pytest.approx(2 * p / (p + 1))


def test_the_interval_is_the_same_twice_and_holds_the_score():
    cards = [card(size=2, members=[i % 3 > 0]) for i in range(12)]
    low, high = interval(cards)
    assert (low, high) == interval(cards)
    assert low < scores(cards)[2] < high


def test_bands_tell_how_often_a_close_article_is_the_same_story():
    cards = [card(outside=[(0.82, 1, True), (0.81, 1, False)]), card(outside=[(0.61, 1, False)])]
    assert bands(cards) == [(0.60, 0, 1), (0.80, 1, 2)]


def test_cards_are_read_from_the_file_and_doubts_are_ignored(tmp_path):
    path = tmp_path / "labels.csv"
    path.write_text(
        "card,period,stratum,stratum_articles,event_size,event_similarity,in_event,other_event_size,similarity,answer\n"
        "c1,tune,front,10,3,0.7,1,3,0.8,same\n"
        "c1,tune,front,10,3,0.7,1,3,0.8,unsure\n"
        "c1,tune,front,10,3,0.7,0,4,0.75,different\n"
    )
    assert load_cards(path) == [Card("c1", "tune", "front", 10, 3, 0.7, [True], [(0.75, 4, False)])]
