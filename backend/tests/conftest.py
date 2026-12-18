"""Test fixtures: a separate test database, created and migrated once, emptied before each test."""

import os
from collections.abc import Iterator
from pathlib import Path

import psycopg
import pytest
from fastapi.testclient import TestClient
from psycopg import sql

from app.adapters.db import connect
from app.api.deps import get_conn
from app.main import app
from app.services.pipeline import cluster_pending, embed_pending
from tests.factories import add_article, add_source, fake_embed

TEST_URL = os.environ["TEST_DATABASE_URL"]
MIGRATIONS = Path("/db/migrations")


@pytest.fixture(scope="session")
def test_database() -> str:
    """Create the test database if needed and apply every migration (they are idempotent)."""
    name = psycopg.conninfo.conninfo_to_dict(TEST_URL)["dbname"]
    assert name.endswith("_test"), "tests must never run on the dev database"
    with psycopg.connect(os.environ["DATABASE_URL"], autocommit=True) as admin:
        if not admin.execute("SELECT 1 FROM pg_database WHERE datname = %s", (name,)).fetchone():
            admin.execute(sql.SQL("CREATE DATABASE {}").format(sql.Identifier(name)))
    with psycopg.connect(TEST_URL, autocommit=True) as conn:
        for migration in sorted(MIGRATIONS.glob("*.sql")):
            conn.execute(migration.read_text())
    return TEST_URL


@pytest.fixture
def conn(test_database: str) -> Iterator[psycopg.Connection]:
    """Give a connection to an empty test database."""
    with connect(test_database) as connection:
        connection.execute("TRUNCATE source, event, article, article_embedding, reading CASCADE")
        connection.commit()
        yield connection


@pytest.fixture
def client(conn: psycopg.Connection) -> Iterator[TestClient]:
    """Give an API client that reads the test database."""
    app.dependency_overrides[get_conn] = lambda: conn
    yield TestClient(app)
    app.dependency_overrides.clear()


@pytest.fixture
def world(conn: psycopg.Connection) -> psycopg.Connection:
    """Build three sources and three events: Syria (3 sources, FR+EN), PSG (1 source), Kolinka (1 source)."""
    add_source(conn, "bbc", country="GB")
    add_source(conn, "rfi", language="fr", country="FR")
    add_source(conn, "nyt", country="US")
    add_article(conn, "bbc", "Syria: peacekeepers killed", hours_ago=5)
    add_article(conn, "rfi", "Syrie : deux casques bleus tués", hours_ago=4)
    add_article(conn, "nyt", "Syria strike: UN says two dead", hours_ago=2.5)
    add_article(conn, "bbc", "Syria: UN demands inquiry", hours_ago=1)
    add_article(conn, "bbc", "PSG win the cup", hours_ago=3)
    add_article(conn, "rfi", "Hommage à Ginette Kolinka", hours_ago=2)
    embed_pending(conn, fake_embed)
    cluster_pending(conn)
    return conn
