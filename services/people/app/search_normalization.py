"""Unicode search normalization contract mirrored by the Content service."""

from __future__ import annotations

import re
import unicodedata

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


def normalize_search_text(value: str) -> str:
    normalized = unicodedata.normalize("NFKC", value or "").translate(_ARABIC_TO_PERSIAN)
    normalized = normalized.replace("ـ", "").replace("\u200c", " ").replace("\u200d", " ")
    normalized = "".join(char for char in normalized if unicodedata.category(char) != "Mn")
    normalized = re.sub(r"[\t\r\n\f\v ]+", " ", normalized)
    return re.sub(r"\s+", " ", normalized.casefold()).strip()
