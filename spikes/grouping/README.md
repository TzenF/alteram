# Quality of the grouping: a measure anyone can repeat

> Status (22/12/2026): the tools and the sample are ready, **the labels are not given yet**. No figure until then.

## What "the same story" means (decided by the author, 22/12/2026)

**One fact and what follows from it**: what it contains, the reactions, the analyses.

- Same: a government's plan, and one measure it announces.
- Different: a row between two leaders at a summit, and the summit's results; two articles on the same theme.
- Can't tell: a round-up of several stories. These answers are left out of the scores.

## How it is measured

- **40 cards.** Each shows one article drawn at random, up to 4 others of its event, and the closest article of 4 other
  events within 72 hours. For each one: same story, different, or can't tell. 266 answers in all.
- **Blind**: the page never receives the groups nor the similarities, and the order is random.
- **Two periods**, 20 cards each: 17 to 19 December to choose thresholds, 20 to 22 December kept for the last check. The
  thresholds in use were chosen on 16 to 18 December.
- **Two strata**: events with 5 outlets or more (what the front page shows), and smaller ones. Each counts for its share of
  the articles.
- **B-cubed** precision and recall: of the articles in the event, how many tell the story; of the story, how many are in
  the event. Another event on the same story counts whole. Intervals come from drawing the cards again 2,000 times.

## Run it

```bash
make grouping-score                # from labels.csv, no database needed
make grouping-score ARGS=--final   # the period kept for the last check: look once the thresholds are settled
make grouping-label                # label on http://localhost:8002; stop and go on when you like
make grouping-label ARGS=--again   # a week later: 8 of the cards again, to know how stable the judge is
make grouping-sample               # draw the cards, from the development database (only read)
```

A card saved by mistake: delete its lines in `labels.csv`, then restart `make grouping-label`. `labels.csv` holds titles, links
and answers; the excerpts shown while labelling stay in `data/`, outside the repository.

## Limits

- 20 cards per period: expect intervals of about ten points on each side. It tells good from bad, not 80 % from 85 %.
- Recall is optimistic: a half of the story that is not among the 4 closest events is never seen.
- One judge, who also uses the application.
- Few pairs above 0.75 between different events (5 in all): the threshold of "a close story" will need more cards.
- Published systems reach about 90 % B-cubed F1 on their own labelled news
  ([Santos et al., 2022](https://arxiv.org/abs/2204.13418)). Other data, other rule: **the two are not comparable**.
