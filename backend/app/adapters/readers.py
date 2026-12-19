"""Reader repository: accounts and their sessions."""

from datetime import timedelta
from uuid import UUID

import psycopg

from app.domain.reader import Reader


def create_reader(conn: psycopg.Connection, name: str, password_hash: str) -> Reader | None:
    """Create an account, or return None if the name is taken; the first one owns what exists already."""
    # Two first accounts created at the same time would both look like the first: one waits for the other.
    conn.execute("LOCK TABLE reader IN SHARE ROW EXCLUSIVE MODE")
    row = conn.execute(
        """
        INSERT INTO reader (name, password_hash, is_owner)
        VALUES (%(name)s, %(hash)s, NOT EXISTS (SELECT 1 FROM reader))
        ON CONFLICT (lower(name)) DO NOTHING
        RETURNING id, name, is_owner
        """,
        {"name": name, "hash": password_hash},
    ).fetchone()
    if row and row["is_owner"]:
        conn.execute("UPDATE reading SET reader_id = %(id)s WHERE reader_id IS NULL", {"id": row["id"]})
        conn.execute("UPDATE saved_item SET reader_id = %(id)s WHERE reader_id IS NULL", {"id": row["id"]})
    conn.commit()
    return Reader(**row) if row else None


def find_account(conn: psycopg.Connection, name: str) -> tuple[Reader, str] | None:
    """Return the account with this name, whatever its case, and its stored password."""
    row = conn.execute(
        "SELECT id, name, is_owner, password_hash FROM reader WHERE lower(name) = lower(%(name)s)",
        {"name": name},
    ).fetchone()
    if row is None:
        return None
    password_hash = row.pop("password_hash")
    return Reader(**row), password_hash


def change_password(conn: psycopg.Connection, reader_id: UUID, password_hash: str) -> None:
    """Replace a reader's password and sign them out everywhere."""
    conn.execute(
        "UPDATE reader SET password_hash = %(hash)s WHERE id = %(id)s",
        {"id": reader_id, "hash": password_hash},
    )
    conn.execute("DELETE FROM reader_session WHERE reader_id = %(id)s", {"id": reader_id})
    conn.commit()


def open_session(conn: psycopg.Connection, token_hash: bytes, reader_id: UUID, lasts: timedelta) -> None:
    """Keep a new session, and forget those that expired."""
    conn.execute("DELETE FROM reader_session WHERE expires_at <= now()")
    conn.execute(
        """
        INSERT INTO reader_session (token_hash, reader_id, expires_at)
        VALUES (%(hash)s, %(id)s, now() + %(lasts)s)
        """,
        {"hash": token_hash, "id": reader_id, "lasts": lasts},
    )
    conn.commit()


def session_reader(conn: psycopg.Connection, token_hash: bytes) -> Reader | None:
    """Return the reader of a session, or None if it is unknown or expired."""
    row = conn.execute(
        """
        SELECT r.id, r.name, r.is_owner FROM reader_session s JOIN reader r ON r.id = s.reader_id
         WHERE s.token_hash = %(hash)s AND s.expires_at > now()
        """,
        {"hash": token_hash},
    ).fetchone()
    return Reader(**row) if row else None


def extend_session(conn: psycopg.Connection, token_hash: bytes, lasts: timedelta) -> None:
    """Make a session last this long from now."""
    conn.execute(
        "UPDATE reader_session SET expires_at = now() + %(lasts)s WHERE token_hash = %(hash)s",
        {"hash": token_hash, "lasts": lasts},
    )
    conn.commit()


def close_session(conn: psycopg.Connection, token_hash: bytes) -> None:
    """Forget a session."""
    conn.execute("DELETE FROM reader_session WHERE token_hash = %(hash)s", {"hash": token_hash})
    conn.commit()
