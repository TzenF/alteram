"""A reader: one account, with its own readings and saved items."""

from dataclasses import dataclass
from uuid import UUID


@dataclass(frozen=True)
class Reader:
    """Someone who signed in; the owner is the first account, the only one that edits the sources."""

    id: UUID
    name: str
    is_owner: bool
