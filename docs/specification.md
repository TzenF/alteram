# Alteram: specification

> Status: V1, V2 and V3 are built (23/12/2026); the online demo is to be published. First written on 16/12/2026, before
> any interface: it is the reference for what Alteram must do, and changes go through it. Technical details live in `architecture.md`; spike results in `spikes/README.md`. Diagrams are Mermaid
> (GitHub draws them).

## 1. Goal

Show, for each news story, **who covers it and who doesn't**, across countries, languages and outlets; and show
the reader **how they read the news**, so that they go beyond their usual sources and topics.

The name comes from *audi alteram partem*, "hear the other side".

**Success criteria**

- the author opens Alteram to follow the news **at least four days a week for a month**, instead of their usual apps;
- on a spot check of the 20 events with the most sources, **at least 18 group the right articles** (one story, no
  intruders);
- a new article appears in its event **less than 20 minutes** after its feed publishes it (host awake);
- a portfolio visitor understands what Alteram does **in under a minute**, from the online demo alone.

## 2. Users

| Profile | Need | Access |
|---|---|---|
| Reader (the author, first user) | follow the news across many outlets, see blind spots, see their own bubble | full local version |
| Other reader | the same, with their own readings and bubble; the list of sources is the owner's | an account on the owner's local version |
| Portfolio visitor | understand the idea and browse real events | online demo, frozen copy, no account |

Single user until V3; accounts since (F24). Not planned: e-mails, sign-in through another site, a profile page, changing
a password or deleting an account in the interface, a list of sources per reader. Before the full application is ever put
online, it would need at least HTTPS, production images instead of the development ones, the deletion of an account, a limit on
sign-ups, and `POST /api/feeds/check` closed or restricted: it fetches any address, which on a server opens the way to
its internal network ([OWASP, SSRF](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html)).

## 3. Use cases

```mermaid
flowchart LR
    R([Reader])
    V([Demo visitor])
    W([Worker, automatic])

    subgraph BOTH["Online demo and local version"]
        direction TB
        UC1("Browse today's events, ranked by coverage")
        UC2("Open an event: who covered it, from where, who was first")
        UC3("See who did NOT cover an event")
    end

    subgraph LOCAL["Local version only"]
        direction TB
        UC4("Open an article (the visit is logged)")
        UC5("See my reading bubble")
        UC6("Manage sources: add, tag, deactivate")
        UC7("Check source health: errors, last fetch")
    end

    subgraph AUTO["Pipeline"]
        direction TB
        UC8("Fetch feeds every 15 min")
        UC9("Embed and group articles into events")
    end

    R --- UC1 & UC2 & UC3 & UC4 & UC5 & UC6 & UC7
    V --- UC1 & UC2 & UC3
    W --- UC8 & UC9
```

## 4. Functional requirements

Priority: **V1** = needed for the first usable version; **V2** = next; **Later** = one at a time, after V2.

### Ingestion

| Id | Requirement | Priority | Status |
|---|---|---|---|
| F1 | Follow a hand-picked list of outlets (country, media type, optional leaning), each with one or more RSS/Atom feeds (front page or sections); each feed has a language and one or more categories (§ 5) | V1 | done (categories: 17/12/2026) |
| F2 | Fetch each feed every 15 minutes with a conditional GET; record errors per source without stopping the others | V1 | done |
| F3 | Store each article once (canonical URL), with title, short excerpt (≤ 300 characters), publication and first-seen dates | V1 | done |
| F4 | Embed each article (multilingual model) and attach it to an event: similarity ≥ 0.70 with the event's centroid **and** ≥ 0.60 on average with its articles, 72 h window | V1 | done (second condition: 18/12/2026; events that are a theme and not a story left out of the lists: 22/12/2026, see `spikes/README.md`) |
| F5 | Detect wire copies (same agency story republished) so they do not inflate source counts | dropped (17/12/2026): signals too rare and noisy, see `spikes/README.md` |
| F6 | Add GDELT, then Bluesky, then Hacker News as sources | Later | — |
| F20 | Give each event categories from the feeds that listed it (weighted vote, § 5), and filter the event list by category | V1 | done (17/12/2026) |

### Events

| Id | Requirement | Priority |
|---|---|---|
| F7 | List recent events ranked by number of distinct sources, with title (the most representative article, closest to the event's centroid), time span and coverage indicators (§ 5) | V1 |
| F8 | Event page: articles grouped by source, with country, delay after the first publisher (F10) and link to the original (language and exact time are not shown since the redesign, F21) | V1 |
| F9 | Event page: **followed sources that did not cover the event** ("who doesn't"); those that ran a close story are listed apart, with a link to it | V1, close stories 23/12/2026 |
| F10 | Event page: who was first in our feeds and each source's delay after it, when it can be known (§ 5) | V1 |
| F11 | Filter events by country, language or media type: an event stays if one of its articles matches them all (language of the article, country and media type of its outlet); counts stay global; combinable with categories (F20) | V2, done (17/12/2026) |
| F12 | Propagation view: timeline of an event across sources and countries | Later |
| F13 | Event summary and tone, generated locally | Later |

### Reader

| Id | Requirement | Priority |
|---|---|---|
| F14 | Opening an article from Alteram logs a reading, then redirects to the original site | V1 |
| F15 | Bubble page: reading indicators over 7 and 30 days (§ 5) | V2, done (17/12/2026) |
| F16 | "Big stories you missed": events with many sources and no reading | V2, done (17/12/2026) |

### Sources and demo

| Id | Requirement | Priority |
|---|---|---|
| F17 | Source health page, one row per feed: outlet, categories, last fetch, last error, articles in the last 24 h | V1 |
| F18 | Add a feed (checked first), deactivate it or change its categories from the Sources page; `make export-sources` writes the database back to the CSV | V2, done (17/12/2026) |
| F19 | Online demo on GitHub Pages from a committed JSON snapshot, seen by a made-up reader: never the author's readings | V1, built (18/12/2026), to be published |

### V3

| Id | Requirement | Priority |
|---|---|---|
| F21 | Visual redesign: give Alteram its own identity (today: a clean but generic editorial look), via mockups first, then `docs/design.md` and the components | V3, done (18/12/2026) |
| F22 | "Read later": save an article or an event from any list, a page listing what was saved, mark it read; a saved article opened later counts as a reading (F14) and is marked read; what was read stays listed 30 days | V3, done (18/12/2026) |
| F23 | Recommendations, in My bubble: the stories the reader opened, as told by outlets they never open; then the topics and places they hardly read (§ 5), with the figures ("0 sport articles, instead of about 7") and two stories to start with. A topic can be declined ("Not for me") and taken back. Before there are enough readings, the page says how many are missing instead of concluding. Not planned: e-mails, notifications, learning from clicks, declining a country or an outlet, suggesting new sources | V3, done (19/12/2026) |
| F24 | Accounts: several readers, each with their own readings, saved items and bubble. Visitors see a welcome page (three questions answered by the story of the moment) and can create an account with a name and a password, without e-mail. The first account is the owner: it takes over the readings made before, and is the only one that changes the sources, which everyone shares. Sign-in lasts 90 days from the last visit | V3, done (18/12/2026) |

## 5. Indicators

The heart of the project. Each indicator must be **defined precisely and change what the reader does**; no
decorative numbers. "Sources" always means distinct **outlets** (two feeds of Le Monde count once). An outlet that
republishes an agency story counts: running it is an editorial choice to cover the story (F5 dropped).

### Categories (V1, since 17/12/2026)

Sixteen categories: world, politics, economy, society, tech, science, health, environment, music, film & TV,
books, video games, arts, sport, ideas, and "general" for front-page feeds. Each feed has one or more (a culture
section is arts, music, film & TV and books).

| Indicator | Definition | Why |
|---|---|---|
| Event categories | weighted vote of the feeds that listed its articles: each feed has one vote, split between its categories ("general" does not vote); a category is kept if it gets at least half the votes of the strongest | what kind of story it is; one mixed feed ("eco-tech") does not make an economy story tech |
| Expected outlets | outlets that covered the event, plus active outlets with an active feed in one of its categories; for an event without category, outlets with a front-page feed | the length of the coverage strip |

### Coverage of an event (V1)

| Indicator | Definition | Why |
|---|---|---|
| Source count | distinct sources with at least one article in the event | how big the story is |
| Countries / languages | distinct countries and languages of those sources (languages: for the filters only, not displayed since F21) | is it a national or a global story? |
| Who doesn't | expected outlets (see Categories) with no article in the event | the blind spots, without blaming a music magazine for skipping a summit |
| Close story | an outlet absent from the event whose closest article in another event, within 72 h, is at 0.75 or more from the event's centroid: it "ran a close story" and is not counted in "had nothing" | the grouping sometimes splits a story in two; each half then called the other's outlets silent |
| First in your feeds | source of the article with the earliest `article_time`, with every other one less than 15 minutes behind. Nobody is named when the second is more than 24 h behind | who ran it first, as far as the feeds tell: they are read every 15 minutes, and a lone early article is more often an older one that joined the event |
| Delay per source | each source's first article time minus the event's first; not shown when nobody is named first | who follows, who leads |

**"Close story" is wrong about one time in six**: of 50 such articles read, 28 told the same story, 14 one next to it, 8
something else (`spikes/README.md`). The page shows the headline, so that the reader can judge. Counts and the cut
of the blocks do not change: a close story is still an absence from this event, which is why the small blocks say "absent".

**Limit of "who doesn't":** we only see what a feed contains. A feed of front-page stories ("une") or of one
section (world news) does not list everything an outlet publishes, so absence from the feed is **not** proof of
non-coverage. The interface must say so, and source tags should record what each feed covers.

### Reading bubble (V2)

| Indicator | Definition | Why |
|---|---|---|
| Outlets in practice | exponential of the Shannon entropy of readings per outlet, over 7 or 30 days: 1 when one outlet is read, n when n outlets are read equally, less when some are read far more; shown rounded, next to the number opened | one number for "am I in a bubble?", in outlets. It replaced a score out of 100 on 23/12/2026: nobody can say what 62 means, and 100 asked to read 98 outlets equally |
| Share by category / country / language / media type | share of readings against share of the articles of active outlets first seen in the period; a reading or an article takes its event's categories, split equally ("No category" if none) | what you read vs what exists |
| Top outlets | the 5 most read outlets and their share | where the bubble comes from |
| Missed big stories | events active in the period with ≥ 5 outlets and no reading of any of their articles, 10 at most | what the bubble hides |

Under 20 readings in the period, the page says its figures do not mean much yet.

### Recommendations (V3)

| Indicator | Definition | Why |
|---|---|---|
| Other side of a story | for the stories read in the last 7 days, the last one first: an article by an active outlet with no reading in 30 days, each outlet once, 3 stories at most. Both articles must be close to the story (cosine ≥ 0.80 with its centroid) and to each other (≥ 0.65). Another country first, then the headline furthest in meaning from the one read | the same facts seen from elsewhere, from the first reading on |
| Hardly read | over 30 days, a category or a country of which a reader picking at random would have opened **at least 5** articles and the reader opened **less than a third** of that; 3 at most, the largest gap first. Countries with fewer than 10 outlets are judged together ("elsewhere"): alone, they publish too little to ever be judged | a gap that is not chance |
| Readings needed | 5 / share of what is published: about 11 for France, 20 for world news, 24 for the US (22/12/2026) | says when an answer can come, instead of a hasty one |

**"The same story" is right about nine times out of ten.** Read by the AI assistant on 19/12/2026 on 65 pairs from random
articles: 57 tell the same story, 3 a neighbouring one, 5 something else (a survivor's tribute facing the portrait of
another survivor). It comes from the grouping, and from preferring the furthest headline. "Furthest" does not mean
"opposite": the page shows both headlines and announces no opposite opinion.

**Why not a plain gap between shares** (the first idea, "2 % of German outlets read, 11 % available"): a simulated reader who
picks at random has a gap of 5 points somewhere in 98 % of cases with 20 readings, and in 83 % with 50. And Germany
is one outlet, 2 % of the articles. With the rule above, the same reader is wrongly told they hardly read something in
4 % of cases with 30 readings, 4 % with 50, 3 % with 100 and 9 % with 200 (2,000 draws each among 20,989 real articles,
22/12/2026; anyone can repeat it with `make random-reader`). The price: small topics (ideas, health) are almost never judged. Languages and media types stay simple
bars: they repeat the country, or rest on labels that are still rough.

## 6. Non-functional requirements

| Id | Requirement |
|---|---|
| N1 | Runs entirely in Docker on the author's Mac; nothing installed on the host |
| N2 | Free: no paid API, no paid hosting; the demo is static (GitHub Pages) |
| N3 | Polite to sources: conditional GET, one request per feed per 15 min, honest User-Agent |
| N4 | Resilient: a failing source or a stopped Ollama never stops the rest; pending work catches up |
| N5 | Light: in normal operation, the pipeline uses the CPU a few seconds per round (embedding ~50 articles per 15 min) |
| N6 | Tested: every pipeline step and every indicator has tests, on a separate test database |
| N7 | English everywhere: code, interface, docs, commits |
| N8 | Event list readable on a phone as well as on a computer |

## 7. Constraints

- **Copyright:** never store or republish full article text; titles, links, short excerpts and derived data only.
  The demo snapshot follows the same rule, and leaves out the headlines of the outlets that keep their feeds for private
  use (`feed-terms.md`).
- **Legitimate sources only:** RSS/Atom and open APIs; no scraping behind logins or anti-bot protections (Le Point,
  Les Echos and Reporterre removed for this reason).
- **Host awake:** ingestion only runs while the Mac is on; a feed only keeps its latest items, so a long sleep can
  lose articles. Accepted for V1.
- **Time:** one person, 15–20 h a week.

## 8. Out of scope (rejected, with the reason)

| Rejected | Reason |
|---|---|
| X / Twitter | paid API; the alternative is scraping |
| Reddit | free access now gated and announced as closing |
| Google News as a foundation | no official API, opaque links; acceptable only to discover outlets |
| Full article text, paywalled content | copyright; excerpts are enough for grouping |
| Sign-in through Google or GitHub, e-mails | an outside service for a local application; a name and a password are enough |
| Political leaning scores from third parties | Alteram's angle is the author's own source grid, not imported ratings |

## 9. Positioning

The closest existing product is **Ground News** (coverage by political side, "Blindspot" feed, paid features).
Alteram differs on purpose:

- **the reader's own bubble** is measured, not only the media's;
- **international and multilingual** by design (countries and languages, later GDELT), not a US left/right axis;
- **propagation over time** (who first, who follows);
- **the author's own source list and tags**, instead of third-party bias ratings;
- **open source and local**.

## 10. Architecture

```mermaid
flowchart LR
    FEEDS[("RSS / Atom feeds")]
    subgraph DOCKER["Docker Compose (local)"]
        W["worker<br/>fetch · embed · group"]
        O["Ollama<br/>bge-m3"]
        DB[("PostgreSQL + pgvector<br/>also the work queue")]
        API["API<br/>FastAPI"]
        WEB["web<br/>Angular"]
    end
    SNAP[["demo snapshot (JSON)"]]
    PAGES["GitHub Pages demo"]

    FEEDS -->|conditional GET| W
    W -->|texts| O
    O -->|vectors| W
    W -->|articles, embeddings, events| DB
    API --> DB
    WEB -->|/api| API
    DB -->|export command| SNAP --> PAGES
```

## 11. Database schema (main tables)

```mermaid
erDiagram
    SOURCE ||--o{ FEED : has
    FEED }o--o{ CATEGORY : "is in"
    FEED }o--o{ ARTICLE : lists
    SOURCE ||--o{ ARTICLE : publishes
    EVENT |o--o{ ARTICLE : groups
    ARTICLE ||--o{ ARTICLE_EMBEDDING : "has, one per model"
    ARTICLE ||--o{ READING : "is opened in"
    EVENT ||--o{ SAVED_ITEM : "is kept as"
    ARTICLE ||--o{ SAVED_ITEM : "is kept as"
    READER ||--o{ READING : logs
    READER ||--o{ SAVED_ITEM : keeps
    READER ||--o{ READER_SESSION : "is signed in with"
    ARTICLE |o--o{ ARTICLE : "duplicate of"

    SOURCE {
        uuid id
        text name
        char country
        text language
        text media_type
        text leaning
        bool active
    }
    FEED {
        uuid id
        text url
        text language
        bool active
        timestamptz last_fetched_at
        text last_error
    }
    CATEGORY {
        text slug
        text label
    }
    ARTICLE {
        uuid id
        text url
        text title
        text excerpt
        timestamptz published_at
        timestamptz first_seen_at
        text language
    }
    ARTICLE_EMBEDDING {
        text model
        vector embedding
    }
    EVENT {
        uuid id
        text model
        vector centroid
        timestamptz first_seen_at
        timestamptz last_seen_at
    }
    READER {
        uuid id
        text name
        text password_hash
        bool is_owner
    }
    READER_SESSION {
        bytea token_hash
        timestamptz expires_at
    }
    READING {
        uuid id
        timestamptz opened_at
    }
    SAVED_ITEM {
        uuid id
        timestamptz saved_at
        timestamptz read_at
    }
```

## 12. Life of an article

```mermaid
stateDiagram-v2
    [*] --> Fetched: the feed lists it (new canonical URL)
    Fetched --> Embedded: Ollama returns its vector
    Fetched --> Fetched: Ollama down, retried next round
    Embedded --> InEvent: close to a recent event (≥ 0.70) and to its articles (≥ 0.60 on average)
    Embedded --> NewEvent: no recent event close enough
    NewEvent --> InEvent: it starts the event
    InEvent --> Read: the reader opens it (logged)
    InEvent --> [*]
    Read --> [*]
```

## 13. Delivery

| Step | Content | Status |
|---|---|---|
| 0 | Clustering spike: model and threshold chosen | done (16/12/2026) |
| 1 | Ingestion pipeline: sources, fetch, embeddings, events, tests | done (16/12/2026) |
| 2 | Read API: events, event detail, who doesn't, first publisher, readings, source health | done (16/12/2026) |
| 3 | Angular front: event list, event page, source health | done (16/12/2026) |
| 4 | README and CI | done (16/12/2026) |
| 4b | Demo snapshot and GitHub Pages (F19) | built (18/12/2026), to be published |
| 4c | Outlets, feeds and categories: 98 outlets, 183 feeds, category filter | done (17/12/2026) |
| 5 | V2: bubble page and missed big stories | done (17/12/2026) |
| 6 | V2: filters by country / language / media type | done (17/12/2026) |
| 7 | V2: source management | done (17/12/2026) |
| 8 | V2: wire copies | dropped (17/12/2026) |
| 9 | V3: visual redesign (F21) | done (18/12/2026) |
| 10 | V3: read later (F22) | done (18/12/2026) |
| 10b | V3: recommendations (F23) | done (19/12/2026) |
| 11 | V3: accounts and welcome page (F24) | done (18/12/2026) |
| 12 | 41 more outlets, 22 more countries: 139 outlets, 224 feeds, 31 countries | done (22/12/2026) |

V1 is reached at the end of step 4b (the demo is F19, a V1 requirement).

## 14. Open questions

- **Event or storyline:** the spike shows threads (a summit, a remark made there, the answers to it) that are
  sometimes one event, sometimes three. **Decided on 22/12/2026: one story is one fact and what follows from it** (what it
  contains, the reactions, the analyses), not a whole thread. `spikes/grouping/` measures how far the grouping is from that.
- **Source tags:** which grid for media type and leaning, and who fills it (the author, by hand)? Needed before
  "who doesn't" and the bubble page can be trusted.
- **What a feed covers:** answered by categories (17/12/2026). Still open: front-page feeds do not vote, so a
  story seen mostly on front pages gets its categories from few feeds; and the categories of a mixed feed are
  hand-picked. Classifying events by their embedding (against single-category feeds) would remove both limits.
