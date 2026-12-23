"""Check that the online demo's data has the format of today's API: an older copy would break the pages.

Usage: python -m app.commands.check_demo <folder>   (see `make check-demo-data`)
"""

import sys
from collections.abc import Iterator
from pathlib import Path

from pydantic import TypeAdapter, ValidationError

from app.api.schemas import (
    Bubble,
    Category,
    EventDetail,
    EventSummary,
    FeedHealth,
    Recommendations,
    SavedItems,
    Welcome,
)

# What each file holds, by name pattern. saved.json is apart: it adds the addresses of the articles.
FORMATS = {
    "categories.json": list[Category],
    "sources.json": list[FeedHealth],
    "welcome.json": Welcome,
    "events.json": list[EventSummary],
    "saved.json": dict[str, SavedItems | dict],
    "recommendations.json": Recommendations,
    "bubble-*.json": Bubble,
    "events/*.json": EventDetail,
}


def problems(folder: Path) -> Iterator[str]:
    """Name each file that is missing or lacks something, with the first thing it lacks."""
    for pattern, model in FORMATS.items():
        adapter = TypeAdapter(model)
        files = sorted(folder.glob(pattern))
        if not files:
            yield f"{pattern}: missing"
        for file in files:
            try:
                adapter.validate_json(file.read_bytes())
            except ValidationError as error:
                first = error.errors()[0]
                place = ".".join(str(part) for part in first["loc"])
                yield f"{file.relative_to(folder)}: {place}: {first['msg']}"


def main() -> None:
    """Print what is wrong in the folder given on the command line, and fail if anything is."""
    found = list(problems(Path(sys.argv[1])))
    if found:
        print(*found[:10], sep="\n")
        sys.exit(f"{len(found)} files do not have the format of the API: run `make export-demo`")
    print("the demo's data has the format of the API")


if __name__ == "__main__":
    main()
