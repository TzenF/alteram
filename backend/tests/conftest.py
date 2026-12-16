"""Test fixtures: a separate test database, created and migrated once, emptied before each test."""

import os
from collections.abc import Iterator
from pathlib import Path

import psycopg
import pytest
from psycopg import sql

from app.adapters.db import connect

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
