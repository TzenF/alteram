"""Dependencies shared by the API routes."""

from collections.abc import Iterator
from typing import Annotated

import psycopg
from fastapi import Cookie, Depends, HTTPException

from app.adapters.db import connect
from app.domain.reader import Reader
from app.services import accounts

# Cookies are shared by every port of localhost: the name must not clash with another project's.
SESSION_COOKIE = "alteram_session"
SessionToken = Annotated[str | None, Cookie(alias=SESSION_COOKIE)]


def get_conn() -> Iterator[psycopg.Connection]:
    """Give each request its own database connection."""
    with connect() as conn:
        yield conn


Conn = Annotated[psycopg.Connection, Depends(get_conn)]


def find_reader(conn: Conn, token: SessionToken = None) -> Reader | None:
    """Return the reader who sent the request, or None if they are not signed in."""
    return accounts.current_reader(conn, token)


def get_reader(reader: Annotated[Reader | None, Depends(find_reader)]) -> Reader:
    """Return the reader who sent the request; refuse it if they are not signed in."""
    if reader is None:
        raise HTTPException(status_code=401, detail="Sign in first")
    return reader


CurrentReader = Annotated[Reader, Depends(get_reader)]


def get_owner(reader: CurrentReader) -> Reader:
    """Return the reader who sent the request; refuse it if they are not the owner."""
    if not reader.is_owner:
        raise HTTPException(status_code=403, detail="Only the owner of this Alteram can change the sources")
    return reader
