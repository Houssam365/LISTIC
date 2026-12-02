from __future__ import annotations

import asyncio
from typing import Any, Optional, Sequence

from ..governance import (
    AIOutput,
    Claim,
    ClaimKind,
    InsufficientEvidence,
    Provenance,
    ensure_valid_output,
)
from .base import SearchHit
from .lexical import K1, B, FIELD_WEIGHTS, Bm25Index, publication_documents

PROJECTION = {"_id": 0, "halId_s": 1, "title_s": 1, "keyword_s": 1, "abstract_s": 1, "authFullName_s": 1, "uri_s": 1, "last_synced": 1}
SEARCHED = ("publications: title, keywords, abstract, authors",)
METHOD = "bm25-baseline"
FORMULA = f"BM25(k1={K1}, b={B}); field weights " + ", ".join(f"{k} x{v}" for k, v in FIELD_WEIGHTS.items())


class SearchIndexCache:
    """Builds the in-process index on first use; call `invalidate` after the publications change."""

    def __init__(self) -> None:
        self._index: Optional[Bm25Index] = None
        self._lock = asyncio.Lock()

    def invalidate(self) -> None:
        self._index = None

    async def get(self, db: Any) -> Bm25Index:
        if self._index is None:
            async with self._lock:
                if self._index is None:
                    publications = await db.publications.find({}, PROJECTION).to_list(None)
                    self._index = Bm25Index(publication_documents(publications))
        return self._index


search_index_cache = SearchIndexCache()


def search_output(hits: Sequence[SearchHit]) -> AIOutput:
    """Wrap hits in the output contract: a relevance score is a derived metric, never a fact about quality."""
    if not hits:
        return ensure_valid_output(
            AIOutput(insufficient_evidence=InsufficientEvidence("no publication matches the query terms", SEARCHED))
        )
    claims = tuple(
        Claim(
            kind=ClaimKind.DERIVED_METRIC,
            text=f"Relevance of \"{h.evidence[0].passage or h.entity_id}\" to the query: {h.score:.2f} (matched terms: {', '.join(h.matched_terms)})",
            provenance=Provenance(sources=("HAL",), transformation=METHOD),
            evidence=h.evidence,
            formula=FORMULA,
        )
        for h in hits
    )
    return ensure_valid_output(AIOutput(claims=claims))
