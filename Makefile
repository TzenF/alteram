# Development shortcuts. Everything runs in Docker.
COMPOSE := docker compose
# Options for `docker compose exec`; in CI: EXEC_FLAGS="-T".
EXEC_FLAGS ?=
EXEC := $(COMPOSE) exec $(EXEC_FLAGS)

.PHONY: up down logs test test-back test-front build-front lint format psql sources export-sources models reset-db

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

lint:        ## Check style and docstrings
	$(EXEC) api sh -c "ruff check . && ruff format --check ."

format:      ## Format the backend code
	$(EXEC) api sh -c "ruff check --fix . && ruff format ."

psql:        ## Open a SQL shell on the dev database
	$(EXEC) db psql -U alteram -d alteram

sources:     ## Load or update outlets, feeds and categories from db/seeds/feeds.csv
	$(COMPOSE) exec -T api python -m app.commands.load_sources < db/seeds/feeds.csv

export-sources: ## Rewrite db/seeds/feeds.csv from the database (after changes made in the interface)
	$(COMPOSE) exec -T api python -m app.commands.export_feeds > db/seeds/feeds.csv.tmp
	mv db/seeds/feeds.csv.tmp db/seeds/feeds.csv

models:      ## Download the embedding model into the Ollama volume
	$(EXEC) ollama ollama pull bge-m3

reset-db:    ## Erase the dev database and replay the migrations (data loss!)
	$(COMPOSE) rm -sf db
	docker volume rm alteram_db-data
	$(COMPOSE) up -d db
