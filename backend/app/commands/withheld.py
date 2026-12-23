"""The outlets whose headlines the online demo leaves out, since the terms of their feeds do not allow it.

They still count in the coverage, which is a fact: only their headlines and links to articles are left out.
What each outlet allows, and where it was read: docs/feed-terms.md.
"""

from typing import Any

# Each outlet and the page its links lead to instead of the article.
WITHHELD = {
    "Aeon": "https://aeon.co/",
    "ANSA": "https://www.ansa.it/english/",
    "Challenges": "https://www.challenges.fr/",
    "Grist": "https://grist.org/",
    "Konbini": "https://www.konbini.com/",
    "L'Équipe": "https://www.lequipe.fr/",
    "Le Figaro": "https://www.lefigaro.fr/",
    "Le Parisien": "https://www.leparisien.fr/",
    "Ouest-France": "https://www.ouest-france.fr/",
    "Polygon": "https://www.polygon.com/",
    "Sciences et Avenir": "https://www.sciencesetavenir.fr/",
    "Siècle Digital": "https://siecledigital.fr/",
    "The Hindu": "https://www.thehindu.com/",
    "The Irish Times": "https://www.irishtimes.com/",
    "The Straits Times": "https://www.straitstimes.com/",
    "The Sydney Morning Herald": "https://www.smh.com.au/",
    "The Times of India": "https://timesofindia.indiatimes.com/",
}

# Shown in place of the headline; the event page of the demo says why.
NOTICE = "Headline not shown"


def without_headlines(node: Any, titles: dict[str, dict]) -> Any:
    """Copy JSON data without the withheld headlines; `titles` gives each event its title, by id."""
    if isinstance(node, list):
        return [without_headlines(item, titles) for item in node]
    if not isinstance(node, dict):
        return node
    copy = {key: without_headlines(value, titles) for key, value in node.items()}
    if "title_language" in copy and "id" in copy:
        event = titles.get(copy["id"], {"title": NOTICE, "language": "en"})
        copy |= {"title": event["title"], "title_language": event["language"]}
    if copy.get("source_name") in WITHHELD:
        copy |= {"title": NOTICE, "language": "en"}
    if copy.get("name") in WITHHELD:
        if copy.get("articles"):
            # One is enough: the others would only repeat the notice.
            first = copy["articles"][0]
            copy["articles"] = [first | {"title": NOTICE, "language": "en", "url": WITHHELD[copy["name"]]}]
        if copy.get("close_story"):
            copy["close_story"] |= {"title": NOTICE, "language": "en"}
    return copy
