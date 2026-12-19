"""Accounts: signing up, signing in, and the sessions that follow."""

import hashlib
import secrets
import threading
import time
from collections.abc import Callable
from datetime import timedelta

import psycopg

from app.adapters import readers as reader_repo
from app.domain.password import NO_PASSWORD, hash_password, verify_password
from app.domain.reader import Reader

# Counted from the last visit: someone who comes back at least once in this time stays signed in.
SESSION_LASTS = timedelta(days=90)


class NameTakenError(Exception):
    """The name already belongs to an account."""


class WrongPasswordError(Exception):
    """No account has this name and this password."""


class TooManyTriesError(Exception):
    """Too many sign-ins failed on this name; the next ones must wait."""


class TryLimit:
    """Counts the recent sign-in tries on each name, in memory."""

    def __init__(self, tries: int, window: timedelta, clock: Callable[[], float] = time.monotonic) -> None:
        """Allow this many tries on a name in any window of this length."""
        self._tries, self._window, self._clock = tries, window.total_seconds(), clock
        self._recent: dict[str, list[float]] = {}
        self._lock = threading.Lock()

    def use(self, name: str) -> bool:
        """Count one more try on a name; return False, without counting it, if there were too many."""
        with self._lock:
            start = self._clock() - self._window
            kept = {key: [t for t in times if t > start] for key, times in self._recent.items()}
            self._recent = {key: times for key, times in kept.items() if times}
            times = self._recent.setdefault(name.casefold(), [])
            if len(times) >= self._tries:
                return False
            times.append(self._clock())
            return True

    def reset(self, name: str) -> None:
        """Forget the tries on a name."""
        with self._lock:
            self._recent.pop(name.casefold(), None)


sign_in_limit = TryLimit(tries=5, window=timedelta(minutes=15))


def _fingerprint(token: str) -> bytes:
    """Return what the database keeps of a session token."""
    return hashlib.sha256(token.encode()).digest()


def _open_session(conn: psycopg.Connection, reader: Reader) -> str:
    """Start a session for a reader and return its token."""
    token = secrets.token_urlsafe(32)
    reader_repo.open_session(conn, _fingerprint(token), reader.id, SESSION_LASTS)
    return token


def sign_up(conn: psycopg.Connection, name: str, password: str) -> tuple[Reader, str]:
    """Create an account, sign it in, and return the reader and the session token."""
    reader = reader_repo.create_reader(conn, name, hash_password(password))
    if reader is None:
        raise NameTakenError
    return reader, _open_session(conn, reader)


def sign_in(conn: psycopg.Connection, name: str, password: str) -> tuple[Reader, str]:
    """Check a name and a password, and return the reader and the token of a new session."""
    if not sign_in_limit.use(name):
        raise TooManyTriesError
    reader, stored = reader_repo.find_account(conn, name) or (None, NO_PASSWORD)
    if not verify_password(password, stored) or reader is None:
        raise WrongPasswordError
    sign_in_limit.reset(name)
    return reader, _open_session(conn, reader)


def current_reader(conn: psycopg.Connection, token: str | None) -> Reader | None:
    """Return the reader a session token belongs to, or None."""
    return reader_repo.session_reader(conn, _fingerprint(token)) if token else None


def extend_session(conn: psycopg.Connection, token: str) -> None:
    """Make a session last its full length again."""
    reader_repo.extend_session(conn, _fingerprint(token), SESSION_LASTS)


def sign_out(conn: psycopg.Connection, token: str) -> None:
    """End a session."""
    reader_repo.close_session(conn, _fingerprint(token))
