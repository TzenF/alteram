# Development shortcuts. Everything runs in Docker.
COMPOSE := docker compose
# Options for `docker compose exec`; in CI: EXEC_FLAGS="-T".
EXEC_FLAGS ?=
EXEC := $(COMPOSE) exec $(EXEC_FLAGS)

.PHONY: up down logs test lint format psql sources models reset-db

up:          ## Build and start everything (database, Ollama, API, worker)
	$(COMPOSE) up --build -d
	@echo "API: http://127.0.0.1:8001/docs"

down:        ## Stop everything (data is kept)
	$(COMPOSE) down

logs:        ## Follow the logs
	$(COMPOSE) logs -f --tail=50

test:        ## Run the backend tests (on a separate test database)
	$(EXEC) api pytest -q

lint:        ## Check style and docstrings
	$(EXEC) api sh -c "ruff check . && ruff format --check ."

format:      ## Format the backend code
	$(EXEC) api sh -c "ruff check --fix . && ruff format ."

psql:        ## Open a SQL shell on the dev database
	$(EXEC) db psql -U alteram -d alteram

sources:     ## Load or update the sources from db/seeds/sources.csv
	$(COMPOSE) exec -T api python -m app.commands.load_sources < db/seeds/sources.csv

models:      ## Download the embedding model into the Ollama volume
	$(EXEC) ollama ollama pull bge-m3

reset-db:    ## Erase the dev database and replay the migrations (data loss!)
	$(COMPOSE) rm -sf db
	docker volume rm alteram_db-data
	$(COMPOSE) up -d db
