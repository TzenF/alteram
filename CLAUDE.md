# CLAUDE.md

**Alteram** (from *audi alteram partem*, "hear the other side"): a personal news radar that ingests many sources,
groups articles into events, and shows **who covers what, and who doesn't** — plus indicators on the author's own
reading bubble. Personal and portfolio project, built solo, 15–20 h/week. The author is also the first user.

The whole project is in **English**: code, comments, docstrings, UI, docs and commits. (Chat with the author may be
in French.)

## Absolute rules

1. **Never `git commit` or `git push` without explicit permission for that specific commit.** Same for anything
   that rewrites or destroys history or files (`reset --hard`, `rebase`, `push --force`, branch deletion,
   `checkout -- .`). At the end of a task: summarise the changes, **propose** a commit message, then wait.
2. **Ask before adding a dependency** (pip, npm, Docker image, Ollama model): say why, and what we'd do without it.
3. **Never modify an existing migration** in `db/migrations/`: add a new numbered file.
4. **No secrets** in code, logs or commits: `.env` only.
5. **Never store or republish full article text**: titles, links, short excerpts and our own derived data only.
6. **Only free sources with a stable, legitimate access** (RSS/Atom, open APIs). No scraping behind logins or
   anti-bot protections, no paid APIs without asking.

## Read before acting

| Before… | Read |
|---|---|
| proposing, planning or starting a feature; defining an indicator | `docs/specification.md` |
| touching a page, a component or a style | `docs/design.md` |
| exporting the demo, adding an outlet | `docs/feed-terms.md` |
| touching the schema, the pipeline, the layers, or proposing a technology | `docs/architecture.md` |
| talking about clustering results or embedding models | `spikes/README.md` |

## How to work

- Give **critical and direct** feedback: flag bad ideas, unverified assumptions, limits.
- **Verify before claiming** anything about an external API or source: they change often.
- Small steps: one feature at a time, tested, before the next. No abstraction "for later".
- Before saying "done": lint and tests pass. Say clearly what was **not** verified.
- Decision changed, new pitfall found: **propose** updating the relevant file in `docs/` in the same task. This
  file stays **under 100 lines**: details go in `docs/`.

## Commands

```bash
make up        # build and start everything; front http://localhost:4201, API http://127.0.0.1:8001/docs
make test      # back (pytest, separate alteram_test database) + front (Vitest); or test-back, test-front
make build-front  # production build of the front (checks budgets: 4 kB of style per component)
make lint      # ruff check + format check (docstrings included); make format fixes; make lint-front (Prettier)
make migrate   # apply every migration to the dev database (back it up first)
make sources   # load/update outlets, feeds and categories from db/seeds/feeds.csv
make export-sources  # rewrite feeds.csv from the database, after changes made in the interface
make logs | make down | make psql
```
**`make reset-db` erases the dev database**: never without the author's agreement.

## Code conventions

- **Docstrings**: every function, method and class has one, a single plain sentence saying *what it does*.
- **Python**: type hints everywhere, Pydantic models for API input/output. Rules live in
  `app/domain/` as pure functions: the domain imports nothing from the other layers (`docs/architecture.md`).
- **SQL only in `app/adapters/`**, named parameters (`%(x)s`).
- **Angular**: standalone components, `signal` / `computed`, `inject()`, `@if` / `@for`, no `any`. HTTP only
  through `core/api/alteram-api.ts`, always to `/api/…`. Tested elements carry a `data-testid`; every component
  has its `.spec.ts`. Styles: no raw values, everything from `_tokens.scss` / `_mixins.scss` (`docs/design.md`).
- Prettier only on the files you changed, never on the whole of `web/src`.
- Everything runs in Docker; nothing is installed on the host. Published ports bind to `127.0.0.1` only.
