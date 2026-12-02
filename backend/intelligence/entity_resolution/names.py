from __future__ import annotations

import re
import unicodedata
from typing import Optional, Sequence, Union

_SEPARATORS = re.compile(r"[\W_]+", re.UNICODE)


def normalize_text(value: Optional[str]) -> str:
    """Accent-, case- and punctuation-insensitive form used for every identity comparison."""
    decomposed = unicodedata.normalize("NFKD", value or "")
    stripped = "".join(c for c in decomposed if not unicodedata.combining(c))
    return _SEPARATORS.sub(" ", stripped.casefold()).strip()


def name_tokens(name: Optional[str]) -> frozenset[str]:
    """Order-insensitive token set: 'Éric BENOIT', 'Benoit Eric' and 'eric-benoit' are equal."""
    return frozenset(normalize_text(name).split())


def normalize_title(title: Union[str, Sequence[str], None]) -> str:
    if isinstance(title, (list, tuple)):
        title = title[0] if title else ""
    return normalize_text(title)
