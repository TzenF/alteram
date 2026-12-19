"""Change a forgotten password: Alteram sends no e-mail, so this is the only way back in.

Usage: python -m app.commands.reset_password   (see `make reset-password`)
"""

import sys
from getpass import getpass

from app.adapters.db import connect
from app.adapters.readers import change_password, find_account
from app.api.schemas import PASSWORD_MIN
from app.domain.password import hash_password


def main() -> None:
    """Ask for a name and a new password, then sign the reader out everywhere."""
    with connect() as conn:
        account = find_account(conn, input("Name: ").strip())
        if account is None:
            sys.exit("No account has this name.")
        password = getpass("New password: ")
        if len(password) < PASSWORD_MIN:
            sys.exit(f"Use at least {PASSWORD_MIN} characters.")
        if getpass("Again: ") != password:
            sys.exit("The two passwords differ.")
        change_password(conn, account[0].id, hash_password(password))
    print("Password changed. Sign in again on every device.")


if __name__ == "__main__":
    main()
