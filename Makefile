# Development shortcuts. Everything runs in Docker.
COMPOSE := docker compose
# Options for `docker compose exec`; in CI: EXEC_FLAGS="-T".
EXEC_FLAGS ?=
EXEC := $(COMPOSE) exec $(EXEC_FLAGS)

.PHONY: up down logs test test-back test-front build-front build-demo lint format psql sources export-sources export-demo reset-password models reset-db measure-test grouping-sample grouping-label grouping-score random-reader

up:          ## Build and start everything (database, Ollama, API, worker)
	$(COMPOSE) up --build -d
	@echo "Front: http://localhost:4201   API: http://127.0.0.1:8001/docs"

down:        ## Stop everything (data is kept)
	$(COMPOSE) down

logs:        ## Follow the logs
	$(COMPOSE) logs -f --tail=50

test: test-back test-front

test-back:   ## Backend tests (on a separate test database)
	$(EXEC) api pytest -q

test-front:  ## Angular tests (Vitest)
	$(EXEC) web npx ng test --watch=false

build-front: ## Production build of the front (checks budgets, 4 kB of style per component)
	$(EXEC) web npx ng build

# GitHub Pages has no router: each page gets its own copy of index.html, and 404.html answers for the events.
build-demo:  ## Build the online demo in web/dist/demo/browser (data in web/demo, see export-demo)
	$(EXEC) web sh -c "npx ng build -c production,demo && cd dist/demo/browser && \
		for page in later bubble sources 404; do cp index.html \$$page.html; done"

lint:        ## Check style and docstrings
	$(EXEC) api sh -c "ruff check . && ruff format --check ."

format:      ## Format the backend code
	$(EXEC) api sh -c "ruff check --fix . && ruff format ."

psql:        ## Open a SQL shell on the dev database
	$(EXEC) db psql -U alteram -d alteram

# Measures (spikes/): what the figures in the documents come from. The database is only read.
MEASURE := $(COMPOSE) --profile spike run --rm

measure-test: ## Tests and style of the measures
	$(MEASURE) -T measure sh -c "ruff check --no-cache . && ruff format --no-cache --check . && \
		cd grouping && python -B -m pytest -q -p no:cacheprovider"

grouping-sample: ## Draw the articles to label (ARGS=--force draws again: old labels no longer match)
	$(MEASURE) -T measure python -B grouping/sample.py $(ARGS)

grouping-label: ## Label them on http://localhost:8002 (ARGS=--again: a few cards a second time)
	$(MEASURE) --service-ports measure python -B grouping/label.py $(ARGS)

grouping-score: ## Print the quality of the grouping (ARGS=--final: the period kept for the last check)
	$(MEASURE) --no-deps -T measure python -B grouping/score.py $(ARGS)

random-reader: ## Print how often "hardly read" is wrong for a reader who picks at random
	$(MEASURE) -T measure python -B bubble/random_reader.py $(ARGS)

sources:     ## Load or update outlets, feeds and categories from db/seeds/feeds.csv
	$(COMPOSE) exec -T api python -m app.commands.load_sources < db/seeds/feeds.csv

export-sources: ## Rewrite db/seeds/feeds.csv from the database (after changes made in the interface)
	$(COMPOSE) exec -T api python -m app.commands.export_feeds > db/seeds/feeds.csv.tmp
	mv db/seeds/feeds.csv.tmp db/seeds/feeds.csv

export-demo: ## Refresh the online demo's data in web/demo (a copy of the database, seen by a made-up reader)
	$(COMPOSE) run --rm --no-deps -T -v "$(CURDIR)/web/demo:/demo" api python -m app.commands.export_demo /demo

reset-password: ## Change a forgotten password (asks for the name, then the new password)
	$(COMPOSE) exec api python -m app.commands.reset_password

models:      ## Download the embedding model into the Ollama volume
	$(EXEC) ollama ollama pull bge-m3

reset-db:    ## Erase the dev database and replay the migrations (data loss!)
	$(COMPOSE) rm -sf db
	docker volume rm alteram_db-data
	$(COMPOSE) up -d db
