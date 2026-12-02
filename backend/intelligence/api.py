from __future__ import annotations

from typing import Any, Callable

from fastapi import APIRouter, Query
from fastapi.encoders import jsonable_encoder

from .retrieval import LexicalRetriever, SearchQuery
from .retrieval.service import METHOD, search_index_cache, search_output


def create_intelligence_router(get_db: Callable[[], Any]) -> APIRouter:
    router = APIRouter(prefix="/api/intelligence", tags=["intelligence"])

    @router.get("/search")
    async def search(q: str = Query(..., min_length=2, max_length=300), limit: int = Query(10, ge=1, le=50)):
        """Keyword search over publications. Lexical baseline: no embeddings, no cross-language matching."""
        index = await search_index_cache.get(get_db())
        hits = await LexicalRetriever(index).search(SearchQuery(q, limit=limit))
        return {
            "query": q,
            "method": METHOD,
            "corpus_size": len(index),
            "output": jsonable_encoder(search_output(hits)),
        }

    return router
