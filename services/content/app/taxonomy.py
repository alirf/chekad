"""Shared normalization and validation primitives for public content taxonomy."""

from __future__ import annotations

import re
import unicodedata
from collections.abc import Iterable

TRACK_FIELDS: dict[str, frozenset[str]] = {
    "olympiad": frozenset({"physics", "computer"}),
    "konkur": frozenset({"humanities", "mathematics", "experimental_sciences"}),
}

_ARABIC_TO_PERSIAN = str.maketrans({
    "ي": "ی",
    "ى": "ی",
    "ك": "ک",
    "ۀ": "ه",
    "ة": "ه",
    "ؤ": "و",
    "إ": "ا",
    "أ": "ا",
})


def normalize_taxonomy_display(value: str) -> str:
    """Normalize visible labels without changing their meaning or transliterating them."""
    normalized = unicodedata.normalize("NFKC", value or "").translate(_ARABIC_TO_PERSIAN)
    normalized = normalized.replace("\u0640", "")
    normalized = re.sub(r"[\t\r\n\f\v ]+", " ", normalized)
    return normalized.strip()


def normalize_taxonomy_key(value: str) -> str:
    """Comparison key tolerant of Arabic/Persian glyphs, diacritics and half-spaces."""
    normalized = normalize_taxonomy_display(value).casefold()
    normalized = normalized.replace("\u200c", " ").replace("\u200d", " ")
    normalized = "".join(char for char in normalized if unicodedata.category(char) != "Mn")
    return re.sub(r"\s+", " ", normalized).strip()


def normalize_controlled_tags(value: str) -> str:
    """Keep the existing comma-separated API contract while de-duplicating tag labels."""
    result: list[str] = []
    seen: set[str] = set()
    for raw in re.split(r"[,،;؛\n\r]+", value or ""):
        label = normalize_taxonomy_display(raw)
        key = normalize_taxonomy_key(label)
        if label and key and key not in seen:
            seen.add(key)
            result.append(label)
    return ", ".join(result)


def normalize_search_text(value: str) -> str:
    """Canonical comparison form shared by public search endpoints."""
    return normalize_taxonomy_key(value)


def valid_track_field(track: str, field: str) -> bool:
    return field in TRACK_FIELDS.get(track, frozenset())


def has_duplicate_label(values: Iterable[str], candidate: str) -> bool:
    key = normalize_taxonomy_key(candidate)
    return bool(key) and any(normalize_taxonomy_key(value) == key for value in values)
