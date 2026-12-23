# Architecture and decisions

> Read before touching the schema, the pipeline or the layers, and before proposing a technology.
> Status: up to date on 23/12/2026; everything described here is implemented. What the product must do:
> `specification.md`. How the grouping rule was chosen and measured: `spikes/README.md`.

## Components

| Component | Role |
|---|---|
| `db` | PostgreSQL 16 + pgvector: official `postgres:16` image plus the apt package (`db/Dockerfile`; the unofficial `pgvector/pgvector` image hit Docker Hub's rate limit in CI) |
| `api` | FastAPI: read events, record readings, manage sources |
| `worker` | one loop, once a minute: fetch due feeds (every 15 min each) → embed pending articles → attach them to events |
| `web` | Angular 22 dev server; `/api` proxied to the API (`web/proxy.conf.mjs`) |
| `ollama` | embeddings (and later summaries), **in Docker**, models in a Docker volume |

**PostgreSQL is the work queue** (16/12/2026): "pending" means an article without an embedding, or without an
event. Each step is idempotent: if Ollama is down, ingestion keeps going and embeddings catch up. Grouping must run
one article at a time in time order, so a single worker is the right model. The grouping rule lives only in the SQL
function `attach_to_event` (centroid = `avg()` of member embeddings, pgvector). Its 72 h window is checked **both
ways** (migration 003): an old article fetched late must not join a newer event. Since migration 006 an article needs
**two** similarities: 0.70 with the event's centroid, and 0.60 on average with its articles (`event_cohesion`). The
second one stops loose events from becoming catch-alls; it is the inner product with the centroid, which is exact
only because embeddings have length 1 and the centroid is never normalised. An embedding model whose vectors are not
of length 1 would break it.

**A theme is not a story** (migration 011, 22/12/2026): "20 best books of 2026" gathers articles on one subject that tell
different things. In a story, most articles have a **twin**, an article of the event at 0.75 or more; `mark_twins` marks them
when an article joins. `is_theme` is true from 5 outlets, when at most 40 % of the articles have one. These events are left
out of the event list, of "Big stories you missed" and of "Hardly read"; their own page still opens.

Coverage indicators are computed **only in the SQL view `event_summary`** (migration 002): counts, countries,
languages, time span, and the title, which is the article **closest to the centroid** (the most
representative one, 16/12/2026). The API reads it; it never recomputes them in Python.

Two indicators need more than the view and are only computed for one event (event page, lead of the list, welcome page),
23/12/2026: **who was first** (`first_sources`, `domain/coverage.py`; the view still has a `first_source` column, no longer
read) and the **close story** of each absent outlet (`missing_sources`, `adapters/events.py`: 0.03 s per event, 0.07 s at worst on 40).

**Languages** (migration 012, 23/12/2026): every title the API returns comes with its language (`language` for an article,
`title_language` for an event, from the SQL function `event_title_language`). It is the language of the feed that listed the
article, not one detected from the text.

Categories (migration 004, 17/12/2026): the view `event_overview` adds to `event_summary` an event's
`categories` (SQL function `event_categories`, a weighted vote of the feeds that listed it) and its
`expected_count` (SQL function `expected_sources`, **the only place where the "who doesn't" rule is written**).
Migration 005 adds `event_main_category`, the one that gives a story its colour: the most voted, except that
"World" wins only when alone (foreign desks file everything there; it took 26 of the top 40 stories, 18/12/2026).
`event_summary` is left as it is so that migration 002 can still be re-applied (a view cannot lose columns).

API (step 2): `GET /api/events` (recent, most covered first; filters `category`, `country`, `language`, `media_type`), `GET /api/events/{id}` (coverage by source with
delays, missing sources flagged when their feed is failing, and `headlines`: up to three articles whose meaning
differs the most, `contrasting_headlines`), `GET /api/articles/{id}/open` (logs a reading,
then redirects with 307: works with a plain link; without an account, it goes to the sign-in page first, so that
the reading is not lost), `GET /api/sources` (one row per feed: outlet,
categories, fetch state, articles in 24 h), `GET /api/categories`, `POST /api/feeds/check` (tries an address once), `POST /api/feeds` (adds a
feed, creating its outlet if new), `PATCH /api/feeds/{id}` (active, language, categories),
`GET /api/saved`, `PUT` / `PATCH` / `DELETE /api/saved/{events|articles}/{id}` (read later; opening a saved article
marks it read), `GET /api/bubble?days=` (V2: outlets opened and not opened, outlets
in practice, shares against what was available, missed big stories). Bubble
counts come from SQL (`adapters/bubble.py`), the indicators from pure functions (`domain/bubble.py`).
`GET /api/recommendations` (F23: other sides of the stories read, blind spots with stories, readings still needed) and
`PUT` / `DELETE /api/recommendations/declined/{category}`; same split, in `recommendations.py` of each layer.

**Accounts** (migration 008, 18/12/2026): `POST /api/auth/sign-up`, `sign-in`, `sign-out`, `GET /api/auth/me` (null when
nobody is signed in; extends the session), and `GET /api/welcome` for visitors.
- **Closed by default**: `main.py` requires an account on whole routers (`get_reader`, 401); changing the feeds requires the
  owner (`get_owner`, 403). A test calls every route of the API without an account: a new route left open by mistake fails it.
- **Every query on `reading`, `saved_item` or `declined_category` takes a `reader_id`.** Events, sources and grouping know nothing of readers.
- Passwords go through `hashlib.scrypt` (N=2^17, r=8, p=1, as OWASP advises; 0.2 s and 128 MB each, two at a time at
  most): no dependency. 12 characters at least. A forgotten password: `make reset-password`.
- The cookie `alteram_session` is `HttpOnly` and `SameSite=Lax`; the database keeps only a SHA-256 of its token. Cookies
  ignore ports: on `localhost` they are shared with other projects, hence the name. `SESSION_COOKIE_SECURE=true` behind HTTPS.
- Five failed sign-ins on a name: 15 minutes of waiting. The count is in the API's memory, so a restart clears it. An
  unknown name gets the same answer, in the same time, as a wrong password (but signing up does tell that a name is taken).
- Front: `core/session.ts` knows the reader before the first page shows; signing in or out reloads the whole page, so
  nothing of a reader stays in memory. `/` is the welcome page or the events.

Layers: the domain holds the rules, as pure functions, and imports nothing from the others. A route reads and writes through
an adapter and applies a rule of the domain; `services` holds what takes several steps (a round of the worker, accounts), and
a route that has no such steps calls the adapter directly. An adapter never imports a route or a service. No generic "source" interface while RSS is the only source: it comes
with the second one (GDELT).

## Data model

- `source`: an **outlet** (Le Monde): name, country, main language, media type, leaning (nullable), active.
- `feed`: an outlet's feed (front page or a section): URL, language, active, fetch state (last fetch, last error,
  ETag, Last-Modified). `feed_category` links it to one or more `category` (16, seeded by migration 004).
- `article_feed`: which feeds listed an article (front page and a section can list the same one).
- `article`: source, canonical URL (unique), title, short excerpt, `published_at`, `first_seen_at`, language,
  `duplicate_of` (nullable).
- `article_embedding`: article, **model name**, vector. Changing model means recomputing, never overwriting.
- `event`: centroid vector, representative title, first/last seen. Counts are computed in SQL, not stored.
- `reader` (migration 008, F24): name (unique whatever its case), hashed password, owner or not (one at most: the first).
  `reader_session`: fingerprint of the token, reader, expiry.
- `reading`: reader, article, opened at. The reader is null only before the first account, which takes those rows over.
- `saved_item` (migration 007, F22): one event **or** one article kept for later by a reader, saved at, read at.
- `declined_category` (migration 009, F23): a topic a reader does not want to be suggested.

## Known pitfalls

- **RSS dates are unreliable** (missing, wrong time zone, update date instead of publication date): store both
  `published_at` and `first_seen_at`; "who published first" must account for it.
- **Embeddings must be multilingual**, or a French and an English article on the same story never meet.
- **Wire copies** (AFP, Reuters, AP) are counted as coverage: detecting them was measured and dropped (F5,
  `spikes/README.md`). The `article.duplicate_of` column stays unused.
- **Ingestion only runs while the host is awake**; a feed only keeps its latest items, so a long sleep can lose
  articles from high-volume outlets. Accepted for V1.
- **Mixed feeds blur categories**: a France 24 "eco-tech" feed is economy *or* tech, never both. A plain union
  of feed categories tagged an ECB appointment as tech; hence the weighted vote (17/12/2026). Front-page feeds do
  not vote, so a story seen mostly on front pages is categorised by few feeds.
- **Feeds that do not answer: mostly the host waking up** (23/12/2026). Over 238 rounds of 20 feeds or more in a week, 15.5 % of the
  feeds did not answer in the first round after a gap of 25 minutes or more, 2.5 % in the others, with as many connections open.
  So the number of connections is not capped: it would not help, and a round without network would last minutes. The feeds
  that did not answer are asked **once more after 30 seconds** (`pipeline.py`); a refusal (403, 429) is an answer and is
  not. The worker logs "second try: n of m feeds answered": read it after a few days to know what this brings.
- **Feeds contain malformed entries** (`https://[site_url]/a`, date `0000-00-00`, NUL character): a bad link skips its entry,
  a bad date is dropped, and a feed that still fails is recorded as failed and asked again 15 minutes later. One such
  entry would have stopped the whole round, asked again every minute (found in a review, 22/12/2026).
- **Many feeds per outlet** (Le Monde: 14) means as many requests per round to one site, each a conditional GET.
  Acceptable so far; spread the fetches if a site starts answering 429.
- **The first fetch of a new feed brings its whole backlog** (183 feeds: about 4,000 articles, ~15 min of CPU
  for the embeddings). The worker embeds everything before the next fetch round.
- **Event categories are recomputed on every read** (`event_categories` is a function, not a column): 26 µs per
  event. Measured 17/12/2026 with ~4,800 events: bubble 0.3 s over 7 or 30 days, event list 0.2 s (an earlier
  1.2 s was taken during the first-fetch backlog). Only the 30-day bubble grows with the database. **Store each
  event's categories once `/api/bubble?days=30` exceeds 1 s**, not before: they would then have to be refreshed on
  every clustering round and every change of a feed's categories (interface and `make sources`).
- **An outlet with a `world` feed is expected on every world story.** Only the world section of a large outlet gets
  `world`; a regional outlet (The Kyiv Independent, Buenos Aires Times) gets `general`: it counts when it runs a story and is
  not blamed when it does not. Tried on a copy on 22/12/2026: 66 to 98 % of the articles of the world sections join a
  story told by others, against 0 to 77 % for the regional outlets; articles without a category go from 10 to 12 %.
- **`expected_sources` costs ~1 ms per event** (4.8 s over all events): fine on the event list, which only computes
  it for events of the last 48 hours with at least two outlets. Never call it over the whole table. The
  recommendations read it only for the stories chosen: with all the candidates, 60 readings took 2 s instead of 0.6 s
  (19/12/2026; 0.4 s of it is the share of each category over 30 days, as for the 30-day bubble). Its `cats` part must
  stay `MATERIALIZED` (migration 010): without it, PostgreSQL works the categories out once per feed, and the event
  list went from 0.4 to 2.6 s with 41 more outlets; with it, 0.2 s.
- **Ollama in Docker on macOS has no GPU access**: fine for embeddings at this volume; to be measured again before
  adding summaries (options then: accept the latency, run Ollama on the host, or a paid API).

## Demo (GitHub Pages)

A frozen copy of the data, committed, read by the front built in demo mode. No API, no database and no
Ollama online. Address: https://tzenf.github.io/alteram/.

- **Data**: `make export-demo` (`app/commands/export_demo.py`) calls the API's own route functions and writes their
  answers to `web/demo/` (about 280 files, 3.3 MB on 23/12/2026): the event list, completed with the top 15 stories of each category,
  every event's detail, the sources, the bubble, the recommendations, the saved items and the welcome page. Titles and links only, no
  excerpt. The headlines of 17 outlets are left out, since they keep their feeds for private use: `commands/withheld.py`
  replaces them once the files are built, and the outlets still count (`feed-terms.md`, 23/12/2026). Each refresh adds about 0.4 MB to the repository: refresh it now and then, not every day.
- **The author's readings never leave**: the reader is made up (`SAMPLE_READINGS`, and no sport). `adapters/sample_reader.py` hides
  `reading`, `saved_item` and `declined_category` behind temporary tables of the same name, then makes the transaction read-only, so
  PostgreSQL itself refuses any write to the real tables.
- **Front**: `ng build -c production,demo` swaps `demo.providers.ts` for `demo.providers.demo.ts`, which provides
  `DemoApi` (`core/api/demo-api.ts`, the one exception to "always to `/api/…`") in place of `AlteramApi`, stops the
  clock (`NOW`) at the time of the copy, and fills `DEMO`, which components read to hide what needs a server. The
  normal build contains neither the data nor `DemoApi`.
- **No accounts online**: the demo opens on the welcome page, whose button ("See the demo") enters as the sample reader; a
  direct link to any page enters too (`readersOnly`).
- **Publication**: `.github/workflows/pages.yml`, on every push to `main`. GitHub Pages has no router: each page has
  its own copy of `index.html`; a direct link to an event goes through `404.html` (right page, status 404).
- `make build-demo` builds it locally in `web/dist/demo/browser`, to be served under `/alteram/`.
- **Two checks**: `make check-demo` looks for the files and events that the built pages lead to (in every CI run), and
  `make check-demo-data` compares `web/demo` with the format of the API (before publishing only: between two exports, the
  committed copy is allowed to be older than the API, and the pages are then broken).
- **Addresses** (23/12/2026): GitHub Pages has no router, so `web/tools/demo-pages.mjs` writes one file per page and per event.
  Those of the events carry their headline as title and link preview, since what draws a preview does not run the application.
  The description and the image (`web/public/preview.jpg`, cut from the README's screenshot) are the same everywhere.

## Technical choices

| Choice | Why | Rejected |
|---|---|---|
| Python / FastAPI | Known stack, best ecosystem for text processing | Go (kept for a later, real-time project) |
| PostgreSQL + pgvector | Relational + vectors in one database | Separate vector database |
| Ollama in Docker | Free, local, nothing installed on the host | Paid embedding API |
| `bge-m3` embeddings, threshold 0.70, 72 h window | Best FR+EN grouping in the spike (16/12/2026) | `qwen3-embedding:0.6b` (3× faster, half the cross-language links) |
| Average similarity ≥ 0.60 on top of the threshold | 19 of the 20 largest events correct instead of 16 (18/12/2026, `spikes/README.md`) | Threshold 0.72 alone (loses good links, FR+EN first) |
| Themes left out by the share of articles with a twin (22/12/2026) | 12 of 15 themes found for 1 story lost of 43; then 6 of 6 for 2 of 26 on events not seen before (`spikes/README.md`) | Average similarity under 0.60 (1 theme of 15; higher, it hides real stories such as a budget or a 10-year plan) |
| Angular | Known; one novelty per project | Svelte, React |
| PostgreSQL as the work queue, one worker | No extra service; grouping is sequential anyway | Redis + arq (arq is maintenance-only, checked 16/12/2026) |

## Development

- Host ports are not the usual ones, so that another project can run at the same time: front `4201`, database `5433`, API `8001`, Ollama `11434`.
- Front: `web/src/app/core/api/alteram-api.ts` is the only HTTP client; `core/loaded.ts` turns a request into
  loading / error / ready; one folder per page in `features/`, lazy-loaded in `app.routes.ts`; a story drawn at
  its true coverage is `shared/coverage-tile` (large) or `shared/coverage-story` (small). Test data builders: `src/app/testing.ts`.
- **Tests run on a separate database** (`alteram_test`), created and migrated by `tests/conftest.py`, emptied
  before each test. The dev database is never touched by tests.
- Migrations run by themselves only on an empty volume. A new migration is idempotent; `make migrate` applies them all in one
  transaction (`make migrate DB=…` for a copy). Tried on a copy of the real database on 23/12/2026: applying the twelve again
  changes no row, function or view, and an error undoes everything.
- **Python versions are pinned** in `backend/constraints.txt` (`pyproject.toml` only names what we use). They grow old: run
  `make upgrade` about once a month, then the tests. The front has `package-lock.json`.
- Outlets and feeds live in `db/seeds/feeds.csv`, one row per feed (`outlet,feed_url,country,language,
  media_type,categories`, categories separated by `;`). `make sources` upserts outlets by name and feeds by URL and
  replaces each feed's categories. A feed or outlet removed from the CSV stays in the database: deactivate it on
  the Sources page. **After a change made on the Sources page, run `make export-sources` before `make sources`**:
  otherwise the older CSV puts the previous categories back (a feed deactivated in the interface stays inactive:
  `make sources` does not touch `active`). Removed: Le Point (403), Les Echos (503) and Reporterre (403 since 22/12/2026,
  removed on the 23rd), which refuse automated readers; checked and left out on 17/12/2026: dead feeds (Inrocks, Première, ActuaLitté, Public Sénat, heise, Korii, NYT Sports; RMC Sport too, since followed through another feed) and
  deal-heavy ones (Les Numériques, Frandroid, Engadget, Journal du Geek). The Independent answers 429 to bursts.

## History: the first scope

What was decided on 16/12/2026, before the first version. What exists today is in `specification.md`.

**In:**
- A hand-picked list of 30–50 RSS/Atom feeds, French and English, each with metadata (country, language,
  media type, optional leaning).
- Polling every 15 minutes, politely (conditional GET with `ETag` / `Last-Modified`).
- Deduplication: same canonical URL (wire copies of one agency story are not merged: F5 dropped).
- Grouping articles into **events** with multilingual embeddings.
- One page: events with their sources, countries, first publisher and source count.
- A log of what the author opens (`reading`), so the history exists before the bubble indicators do.

**Later, one at a time:** GDELT, Bluesky (Jetstream), Hacker News, summaries, tone, bubble indicators,
propagation visualisation.

**Out:** X/Twitter (paid API), Reddit (gated, unstable), full article text.
