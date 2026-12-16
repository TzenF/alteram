# Spikes

> Feasibility tests. History, not maintained code.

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

### Not verified

- Only the top 15 clusters per threshold were read: **missed merges (recall) were not checked**, nor singletons.
- One snapshot of 1–2 days: no test of propagation over time or of the 72 h window.
- No labelled set: judgement by eye only.
- Feeds to fix: Le Point (404), Les Echos (410 Gone), The Independent (429 rate limited).
