"""Password hashing with scrypt, from the standard library."""

import base64
import hashlib
import hmac
import os
import threading
import unicodedata

# Cost advised by the OWASP password storage cheat sheet: 128 MB of memory and about 0.2 s per try.
_N, _R, _P = 2**17, 8, 1
_MAX_MEMORY = 2**28
# Two at a time at most: without a limit, a burst of sign-ins would exhaust the memory.
_slots = threading.BoundedSemaphore(2)


def _derive(password: str, salt: bytes, n: int, r: int, p: int) -> bytes:
    """Compute the scrypt key of a password."""
    # The same password typed on two systems can differ in its Unicode form.
    text = unicodedata.normalize("NFKC", password).encode()
    with _slots:
        return hashlib.scrypt(text, salt=salt, n=n, r=r, p=p, maxmem=_MAX_MEMORY, dklen=32)


def _encode(salt: bytes, key: bytes) -> str:
    """Write a salt and a key as one line of text, with the cost used."""
    return "$".join(
        ["scrypt", str(_N), str(_R), str(_P), *(base64.b64encode(b).decode() for b in (salt, key))]
    )


def hash_password(password: str) -> str:
    """Return the text to store for a password."""
    salt = os.urandom(16)
    return _encode(salt, _derive(password, salt, _N, _R, _P))


def verify_password(password: str, stored: str) -> bool:
    """Tell whether a password matches the text stored for it."""
    _, n, r, p, salt, key = stored.split("$")
    derived = _derive(password, base64.b64decode(salt), int(n), int(r), int(p))
    return hmac.compare_digest(derived, base64.b64decode(key))


# Matches no password; checked when the name is unknown, so that the answer takes as long as for a known one.
NO_PASSWORD = _encode(bytes(16), bytes(32))
