# Quality of the grouping: a measure anyone can repeat

> Status (22/12/2026): first measure, on both periods. **The judge is the AI assistant that also
> wrote the grouping rule**, checked by the author on 2 cards only. A first idea of the quality, not a proof.

## Results (20 cards per period)

| 20 to 22 December (last check) | Precision | Recall | F1 | 95 % interval of F1 |
|---|---|---|---|---|
| All articles | 97 % | 92 % | 95 % | 90 to 98 % |
| Events with 5 outlets or more | 92 % | 88 % | **90 %** | 84 to 95 % |
| Smaller events | 100 % | 94 % | 97 % | 90 to 100 % |

| 17 to 19 December | Precision | Recall | F1 | 95 % interval of F1 |
|---|---|---|---|---|
| All articles | 90 % | 83 % | 86 % | 75 to 94 % |
| Events with 5 outlets or more | 74 % | 69 % | **72 %** | 55 to 85 % |
| Smaller events | 97 % | 89 % | 93 % | 78 to 100 % |

- **The two periods disagree on big events** (72 % and 90 %) with the same rule: 12 cards are few, and one catch-all changes
  everything. Quote both.
- **Big events are the weak side.** From 17 to 19 December, three of the 12 cards fall in a catch-all: the Christmas films (154 articles, two cards)
  and Russia, Ukraine and the G20 (57 articles).
- **Average similarity does not tell them apart**, although these cards suggested it (0.628 and 0.646, the others from 0.692):
  reading 68 events showed real stories in between ([`../README.md`](../README.md), "Themes shown as stories").
- **Follow-ups are split**: the King's answer to the plan to abolish the Lords is not with the plan itself (61 articles).
- **Author and assistant** gave the same answer for 10 of 13 pairs. Two of the three gaps are round-ups that the assistant
  left out and the author counted as the same story.
- The last check was opened once, after the rule for themes. That rule changes the lists, not the grouping: same scores.

## What "the same story" means (decided by the author, 22/12/2026)

**One fact and what follows from it**: what it contains, the reactions, the analyses.

- Same: a government's plan, and one measure it announces.
- Different: a row between two leaders at a summit, and the summit's results; two articles on the same theme.
- Can't tell: a round-up of several stories. These answers are left out of the scores.

## How it is measured

- **40 cards.** Each shows one article drawn at random, up to 4 others of its event, and the closest article of 4 other
  events within 72 hours. For each one: same story, different, or can't tell. 266 answers in all.
- **Two judges**: the assistant answered every card (`labels-assistant.csv`, used for the scores); the author's answers
  (`labels-author.csv`) say how far to trust it.
- **Blind**: the page never receives the groups nor the similarities, and the order is random. The assistant judged the same
  text, before any score. Not perfectly blind: it had seen the event sizes of 12 cards, and knows how cards are built.
- **Two periods**, 20 cards each: 17 to 19 December to choose thresholds, 20 to 22 December kept for the last check. The
  thresholds in use were chosen on 16 to 18 December.
- **Two strata**: events with 5 outlets or more (what the front page shows), and smaller ones. Each counts for its share of
  the articles.
- **B-cubed** precision and recall: of the articles in the event, how many tell the story; of the story, how many are in
  the event. Another event on the same story counts whole. Intervals come from drawing the cards again 2,000 times.

## Run it

```bash
make grouping-score                # from the labels, no database needed
make grouping-score ARGS=--final   # the period kept for the last check: look once the thresholds are settled
make grouping-label                # answer the same cards yourself, on http://localhost:8002; stop when you like
make grouping-sample               # draw the cards, from the development database (only read)
```

A card saved by mistake: delete its lines in `labels-author.csv`, then restart `make grouping-label`. The labels hold titles, links
and answers; the excerpts shown while labelling stay in `data/`, outside the repository.

## Limits

- 20 cards per period: intervals of 10 to 15 points on each side. It tells good from bad, not 80 % from 85 %.
- Recall is optimistic: a half of the story that is not among the 4 closest events is never seen.
- The main judge is an AI that knows the rule it is judging; only more cards from the author can settle that.
- Few pairs above 0.75 between different events (5 in all): the threshold of "a close story" will need more cards.
- Published systems reach about 90 % B-cubed F1 on their own labelled news
  ([Santos et al., 2022](https://arxiv.org/abs/2204.13418)). Other data, other rule: **the two are not comparable**.
