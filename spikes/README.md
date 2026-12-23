# Spikes

> Feasibility tests. History, not maintained code, except the measures behind the figures in the documents:
> [`grouping/`](grouping/README.md) (is an event one story?) and `bubble/random_reader.py` (is "hardly read" ever wrong for a
> reader who picks at random? `make random-reader`).

## Clustering (16/12/2026): `spikes/clustering/`

**Question:** can multilingual embeddings group French and English articles into events, without a labelled set?

**Setup:** one fetch of 31 RSS feeds (15 FR, 16 EN; 28 answered), 949 articles covering about 1–2 days. Text
embedded = title + first 300 characters of the excerpt. Incremental clustering in time order: an article joins the
closest cluster seen in the last 72 h if the cosine similarity with its centroid reaches the threshold, else it
starts a new one. Ollama in Docker, CPU only (Apple Silicon, no GPU in Docker).

Run it: `docker compose --profile spike run --rm spike fetch | embed MODEL | stats MODEL | cluster MODEL 0.6 0.7`.
Data and reports go to `spikes/clustering/data/` (git-ignored: they contain article titles).

### Results

| Model | Size | Speed (CPU) | Clusters ≥ 2 sources at 0.70 | FR+EN clusters at 0.70 |
|---|---|---|---|---|
| `bge-m3` | 1.2 GB | 189 ms/article | 76 | **28** |
| `qwen3-embedding:0.6b` | 639 MB | 60 ms/article | 75 | 15 |

- **It works.** At 0.70 the top clusters are almost all correct events (same story, many outlets, both languages).
- **`bge-m3` is chosen**: it joins French and English coverage of the same story far more often (e.g. a strike in
  Syria: 14 sources FR+EN with `bge-m3`, 9 English-only sources with `qwen3`). Cross-language grouping is the core
  of the project; the speed gap does not matter at ~50 new articles per 15 minutes (~10 s of CPU).
- **Threshold 0.70.** At 0.60–0.65, clusters chain into catch-alls (52 articles mixing a G20 summit, US Congress and
  China). At 0.75+, cross-language links disappear first.
- **Known errors at 0.70:** thematic merges of distinct events (two countries announcing prisoner pardons the same
  week), and story-thread drift (a new government's inquiry merged with protests under the same government).
- **Granularity is the real design question:** "an event" vs "a story thread" (a summit, a remark made there, the
  answers to it). A two-level model (events inside storylines) may be needed later.
- **Wire-copy detection did not trigger** (0 pairs ≥ 0.95): title + excerpt are rewritten by each outlet. Detecting
  wire copies needs another signal (e.g. near-identical titles or excerpts, agency credits): not solved.

## Grouping quality (18/12/2026): a second condition

9,400 articles (two days) replayed outside the app; the replay gives exactly the app's events at 0.70.

- **Reading the 20 events with the most outlets: 16 correct.** Wrong: a catch-all of 34 articles about AI; a G20
  summit merged with the next day's EU summit; *Avengers* with *Dune* and wrestling; an Israeli inquiry with protests.
- **Cause**: the centroid of a loose event is vague, so it attracts anything on its theme and gets vaguer.
- **Fix**: the article must also have an average similarity of at least 0.60 with the event's articles.

| | 0.70 alone | + average ≥ 0.60 | 0.72 alone |
|---|---|---|---|
| Largest 20 events correct | 16 | 19 | not read |
| Pairs grouped that should be (precision) | 95 % | 96 % | 100 % |
| Same-story pairs grouped (recall) | 71 % | 70 % | 63 % |
| Events ≥ 2 outlets, of which FR+EN | 776, 238 | 792, 241 | 749, 224 |

- **Limits**: the AI catch-all shrinks (22 to 9 outlets) but remains; the Israeli event is still mixed; one British plan
  is still split in two. With the articles of a round in another order, the cost in recall is 4 to 6 points, not 1.
- **Weak measure**: 205 pairs (0.50 to 0.85 similarity) and 20 events judged by the AI assistant that wrote the rule, not
  blind, and 0.60 was chosen on the same two days. Measured again since, on articles drawn at random:
  [`grouping/`](grouping/README.md).

### Read again (22/12/2026)

The 20 events with the most outlets among those active over four days (1,100 headlines), read by the same AI assistant.

- **16 correct**, not 19. Mixed: the AI catch-all again (41 articles, 23 outlets, no story in common); the G20 with the
  EU summit of the next day; Israeli protests with about 12 articles on Gaza, settlements and the 7 October inquiry, out
  of 92; Anthropic's biology announcement with its new models and its "constitution" (9 articles of 26).
- **One story split in two**: Burnham's 10-year plan, and the abolition of the House of Lords it announces (centroids at
  0.89).
- **Nothing changed.** The average similarity between articles of an event is 0.59 for the AI catch-all and 0.63 for the
  G20, but 0.645 for *Avengers*, which is correct: a stricter condition has almost no room. An event falls
  under 0.60 because the condition is checked when an article joins, not afterwards.
- **Limit**: some of these events began on the days the thresholds were chosen on.

### Themes shown as stories (22/12/2026)

**Question:** can the lists leave out the events that are a subject ("20 best books of 2026"), not a story?

The 68 loosest events of 5 outlets or more (average similarity under 0.68, of 369) were read by the AI assistant, 10 headlines
each, in random order, without their similarity: 15 themes, 43 stories, 10 mixed.

| Rule | Themes found | Stories lost |
|---|---|---|
| Average similarity under 0.60 (first idea) | 1 of 15 | 0 of 43 |
| Average similarity under 0.65 | 10 of 15 | 9 of 43 |
| **At most 40 % of the articles have a twin (similarity ≥ 0.75)** | **12 of 15** | **1 of 43** |

- **Checked on 35 other events**, never read before, flagged and not flagged mixed together: 6 themes of 6 found, 2 stories of
  26 lost. Both have 4 outlets, and the rule only applies from 5.
- **In use**: 14 of 369 events are left out. One is wrong (Google's new models, 6 articles).
- **Limits**: same judge as before, the AI assistant, and it had seen the similarity of the 48 loosest events, with their title,
  before reading them. The rule finds events that are *all* theme. A real story that swallowed others stays in the lists:
  the Christmas films (154 articles), the G20 with Ukraine (57). None of the 40 cards of [`grouping/`](grouping/README.md) falls
  in a theme, so they say nothing about this rule.

### Close stories of absent outlets (23/12/2026)

The grouping sometimes splits a story in two, and each half then listed the other's outlets as having "nothing in their
feed". For the outlets absent from 150 events of 5 outlets or more, the closest article in another event within 72 h was
looked up, and 100 were read by the AI assistant without their similarity: 25 in each band of similarity with the event's
centroid (0.65–0.70, 0.70–0.75, 0.75–0.80, 0.80 and more).

| Similarity at least | Read | Same story | One next to it | Something else |
|---|---|---|---|---|
| 0.70 | 75 | 38 | 19 | 18 |
| **0.75** | **50** | **28** | **14** | **8** |
| 0.78 | 33 | 22 | 9 | 2 |
| 0.80 | 25 | 18 | 7 | 0 |

- **In use: 0.75.** It is wrong 8 times in 50; 0.78 is wrong 2 times in 33 but misses more real ones. The page shows the
  headline, so a wrong link is seen at once, while a false "had nothing" cannot be checked by the reader.
- On the 40 most covered events of 23/12/2026: 59 of 657 absences become a close story.
- **Limits**: one judge, the AI assistant; the threshold was chosen on these pairs and not checked on others. Below 0.75,
  14 of the 50 read also told the same story: those outlets are still said to have had nothing.

## Wire copies, other signals (17/12/2026): dropped

Measured on 6,906 articles and one fetch of the 183 feeds (5,369 entries), to decide F5.

- **Agency named in title or excerpt**: 11 articles of 6,906. Feeds strip the credit.
- **Near-identical titles** (difflib ratio ≥ 0.9, different outlets, same event): 23 pairs, many of them
  independent articles with similar headlines (The Verge and Wired on the TikTok fine, with different amounts).
- **Exactly identical titles**: 6 of the 555 events covered by at least two outlets. Likely wire copies, too rare
  to change counts.
- **Feed `author` field**: 198 entries (3.7 %) name an agency, from about 10 outlets. Ambiguous: Libération's
  "Libération ., AFP ." often credits the photo; "20 Minutes avec AFP" is a rewrite, not a copy; "Mike
  Bloomberg, opinion contributor" matches. Clean cases (an agency alone as author: The Guardian, NPR, SCMP) are
  a handful.
- **Decision**: no detection. The effect on counts would be tiny, false positives would remove real coverage, and
  running an agency story is still an editorial choice to cover it. Revisit only with a source of full agency
  credits (none free found).

### Not verified

- Only the top 15 clusters per threshold were read: **missed merges (recall) were not checked**, nor singletons.
- One snapshot of 1–2 days: no test of propagation over time or of the 72 h window.
- No labelled set: headlines read by the AI assistant only.
- Feeds to fix: Le Point (404), Les Echos (410 Gone), The Independent (429 rate limited).
