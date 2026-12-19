"""Account routes: sign up, sign in, sign out, and who is signed in."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Response

from app.api.deps import SESSION_COOKIE, Conn, SessionToken, find_reader
from app.api.schemas import Credentials, Me, NewAccount
from app.config import settings
from app.domain.reader import Reader
from app.services import accounts

router = APIRouter(prefix="/api/auth", tags=["accounts"])


def _keep(response: Response, token: str) -> None:
    """Give the browser the session token, out of reach of the page's scripts."""
    response.set_cookie(
        SESSION_COOKIE,
        token,
        max_age=int(accounts.SESSION_LASTS.total_seconds()),
        httponly=True,
        samesite="lax",
        secure=settings.session_cookie_secure,
    )


def _me(reader: Reader) -> Me:
    """Describe a reader to themself."""
    return Me(name=reader.name, is_owner=reader.is_owner)


@router.post("/sign-up", status_code=201)
def sign_up(conn: Conn, body: NewAccount, response: Response) -> Me:
    """Create an account and sign it in."""
    try:
        reader, token = accounts.sign_up(conn, body.name, body.password)
    except accounts.NameTakenError:
        raise HTTPException(status_code=409, detail="This name is taken") from None
    _keep(response, token)
    return _me(reader)


@router.post("/sign-in")
def sign_in(conn: Conn, body: Credentials, response: Response) -> Me:
    """Sign in with a name and a password."""
    try:
        reader, token = accounts.sign_in(conn, body.name, body.password)
    except accounts.TooManyTriesError:
        raise HTTPException(status_code=429, detail="Too many tries, wait 15 minutes") from None
    except accounts.WrongPasswordError:
        raise HTTPException(status_code=401, detail="Wrong name or password") from None
    _keep(response, token)
    return _me(reader)


@router.post("/sign-out", status_code=204)
def sign_out(conn: Conn, response: Response, token: SessionToken = None) -> None:
    """End the current session, if there is one."""
    if token:
        accounts.sign_out(conn, token)
    response.delete_cookie(SESSION_COOKIE)


@router.get("/me")
def me(
    conn: Conn,
    reader: Annotated[Reader | None, Depends(find_reader)],
    response: Response,
    token: SessionToken = None,
) -> Me | None:
    """Tell who is signed in (nothing if nobody is), and make their session last longer."""
    if reader is None or token is None:
        return None
    accounts.extend_session(conn, token)
    _keep(response, token)
    return _me(reader)
