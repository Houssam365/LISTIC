from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Mapping, Optional, Sequence

from ..governance import Evidence


@dataclass(frozen=True)
class SearchQuery:
    text: str
    limit: int = 10
    filters: Optional[Mapping[str, str]] = None


@dataclass(frozen=True)
class SearchHit:
    """A retrieval result. It must carry evidence so downstream claims can cite it."""

    entity_type: str
    entity_id: str
    score: float
    evidence: tuple[Evidence, ...]
    matched_terms: tuple[str, ...] = ()  # why it matched, for display

    def __post_init__(self) -> None:
        if not self.evidence:
            raise ValueError("SearchHit requires at least one evidence item")


class Retriever(ABC):
    @abstractmethod
    async def search(self, query: SearchQuery) -> Sequence[SearchHit]:
        """An empty result is valid and must be surfaced as insufficient evidence, not padded."""
