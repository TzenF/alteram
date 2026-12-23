# Alteram

*Audi alteram partem*: hear the other side.

Alteram is a personal news radar. It follows a list of news outlets from several countries and in several
languages, groups their articles into **events**, and shows for each story **who covers it, who was first, and
who doesn't**. It also looks at the reader: how diverse your own reading is, and which big stories you missed.

**[Try the online demo](https://tzenf.github.io/alteram/)**: real news, frozen at one moment, seen by a made-up reader.

![The event list: each story is a block cut at the share of outlets that ran it](docs/images/events.jpg)

It is a personal project: I made it to read the news beyond my usual sources, and I am its first user. I direct it, and
an AI assistant writes the code: see [How it was built](#how-it-was-built).

## Three decisions worth discussing

**1. When are two articles the same story?** Each article becomes a vector, computed on the spot by a multilingual model, so a
French and an English article can meet. One similarity threshold was not enough: it made a "story" of 34 articles about AI. An article
must now be close to the event's centre *and* to its articles on average. Measured on two sets of 20 articles drawn at
random: 86 % and 95 % (B-cubed F1), but 72 % and 90 % on the big events of the front page.
[How it was measured, and why these figures are only a first idea](spikes/grouping/README.md)

**2. When does a reader neglect a topic?** Comparing shares ("2 % of your readings, 11 % of the news") looks obvious and is
wrong: a simulated reader who picks at random has a gap of 5 points somewhere in 98 % of cases after 20 readings. Alteram
speaks only when chance would have given at least 5 articles and the reader opened less than a third of that. The same random reader is
then wrongly told so in 3 to 4 % of cases with 30 to 100 readings, 9 % with 200. `make random-reader` replays it.
[The rule and its price](docs/specification.md#recommendations-v3)

**3. How to publish a demo of a private tool?** The demo is a copy of the real database, which knows what its owner reads.
During the export, empty temporary tables hide the reader's own, then the transaction becomes read-only: PostgreSQL itself
refuses a mistake, and tests check it. The headlines of 17 outlets that keep their feeds for private use are left out too, but
these outlets still count. [The export](docs/architecture.md#demo-github-pages), [the terms of each feed](docs/feed-terms.md)

## What it does today

- **Follows** 138 outlets through 223 RSS feeds, in French and English, from 31 countries, every 15 minutes, sorted into 16
  categories.
- **Events**: the stories of the last 48 hours, each drawn as a block cut at its true coverage: solid for the outlets that ran
  it, pale for those that follow this kind of story and had nothing. A music magazine is not expected to cover a summit.
- **One event**: who ran it, in which order and with which headline, who had nothing in their feed, and who ran a close story
  instead.
- **My bubble**: what you read against what is published, the big stories you missed, and ways out: the stories you read as told
  by outlets you never open, and the topics you hardly read.
- **Read later, accounts, and a page on the health of the feeds.**

## How it works

```mermaid
flowchart LR
    FEEDS[("RSS / Atom feeds")] -->|every 15 min| W["worker"]
    W <-->|embeddings| O["Ollama, bge-m3"]
    W --> DB[("PostgreSQL + pgvector")]
    API["FastAPI"] --> DB
    WEB["Angular"] -->|/api| API
```

- **Grouping**: an article joins the closest recent event (cosine similarity ≥ 0.70 with the event's centroid
  and ≥ 0.60 on average with its articles, within 72 hours), otherwise it starts a new one. The rule lives in a
  single SQL function. Model and thresholds were chosen by measuring on real feeds (`spikes/README.md`).
- **PostgreSQL is also the work queue**: an article waits until it has an embedding, then an event. If the model
  is down, ingestion goes on and the rest catches up.
- **Everything runs locally in Docker**, for free: no paid API, no cloud.

## Limits, on purpose and not

- Only legitimate sources (RSS, open APIs): no scraping. Three outlets were removed because they refuse automated
  readers, and the [terms of the feeds](docs/feed-terms.md) decide what the demo shows.
- No full article text is stored: titles, links and short excerpts only.
- "Who doesn't" is only as good as the feeds: a front-page feed does not list everything an outlet publishes, so
  absence is a hint, not proof. The interface says so.
- Ingestion runs only while the host is awake.

## How it was built

I direct the project; [Claude Code](https://claude.com/claude-code), an AI coding assistant, writes the code, the tests and
most of the documentation. The commits are co-signed accordingly.

- **What I decide**: what gets built and in which order, the visual style (chosen among mock-ups, after rejecting others),
  what is dropped. No commit is made without my agreement.
- **How the result is checked**: written rules ([`CLAUDE.md`](CLAUDE.md)), tests and lint on every push, measurements on
  real articles before a rule is chosen, and reviews by a separate agent that did not write the code.
- **Two mistakes caught that way**:
  - *Catch-all events.* The first grouping rule put 34 articles about AI in one "story". Reading the 20 largest events showed
    it, and a second condition was added. At the last reading, 16 of the 20 were right. Events that are a subject and not
    a story are now left out of the lists; a real story that swallowed others still is not caught.
  - *One broken link could stop everything.* A review found that a single malformed feed entry would block the whole
    ingestion. It was reproduced in a test, then fixed, before it happened for real.
- **A known weakness**: the judge of the grouping's quality was the assistant itself, checked by the author on 2 cards. The
  figures above are a first idea, not a proof.

## Run it

Requirements: Docker. Nothing else is installed on the host.

```bash
make up        # build and start everything
make models    # download the embedding model (bge-m3, about 1.2 GB) into a Docker volume, once
make sources   # load outlets, feeds and categories from db/seeds/feeds.csv
make export-sources  # write the feeds changed in the interface back to feeds.csv
```

Then open http://localhost:4201 and create an account: the first one is the owner, the only one that can change the
sources. The worker fills the database within a few minutes; the API documentation is at
http://127.0.0.1:8001/docs.

```bash
make test      # backend (pytest, on a separate test database) and front (Vitest)
make lint      # ruff, docstrings included
make down      # stop everything, data is kept
make reset-password  # change a forgotten password (Alteram sends no e-mail)
make export-demo  # refresh the online demo's data from the local database
```

## Stack

Python 3.12 and FastAPI, PostgreSQL 16 with pgvector, Ollama with `bge-m3`, Angular 22. Tests with pytest and
Vitest; CI on GitHub Actions.

## Documentation

- [Specification](docs/specification.md): goals, requirements, indicators, diagrams, roadmap.
- [Architecture and decisions](docs/architecture.md): components, data model, choices and what was rejected.
- [Visual charter](docs/design.md): the visual style and its rules.
- [Terms of the feeds](docs/feed-terms.md): what each outlet allows, and what the demo leaves out.
- [Spikes](spikes/README.md): the clustering test that chose the model and the threshold.

## Status

The three planned versions are built. Next: living with it, and correcting what daily use shows. It is made to run on
one's own computer: [what is missing before it could be hosted](docs/specification.md#2-users).

## Licence

The code is under the [MIT licence](LICENSE). It does not cover the headlines in the demo's data (`web/demo`), which
belong to the outlets that published them ([terms](docs/feed-terms.md)), nor the Schibsted Grotesk font, under the SIL Open Font License.
