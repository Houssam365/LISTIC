"""Deterministic in-process providers for tests and local contract checks.

They are never registered in `default_registry`; tests register them explicitly.
"""

from __future__ import annotations

import hashlib
from typing import Literal, Mapping, Optional, Sequence

from .base import (
    EmbeddingProvider,
    EmbeddingResult,
    GenerationResult,
    Message,
    ModelProvider,
    OCRPage,
    OCRProvider,
    OCRResult,
    ProviderInfo,
    RerankerProvider,
    RerankItem,
    RerankResult,
)


class FakeModelProvider(ModelProvider):
    def __init__(self, reply: str = "ok", structured: Optional[Mapping[str, object]] = None) -> None:
        self._info = ProviderInfo(adapter="fake", model="fake-model", version="0")
        self._reply = reply
        self._structured = structured
        self.calls: list[Sequence[Message]] = []

    @property
    def info(self) -> ProviderInfo:
        return self._info

    async def generate(self, messages, *, max_tokens=1024, temperature=0.0, response_schema=None) -> GenerationResult:
        self.calls.append(messages)
        structured = self._structured if response_schema is not None else None
        return GenerationResult(text=self._reply, info=self._info, structured=structured)


class FakeEmbeddingProvider(EmbeddingProvider):
    """Hash-based vectors: identical text gives identical vectors, no semantic meaning."""

    def __init__(self, dimensions: int = 8) -> None:
        self._dims = dimensions
        self._info = ProviderInfo(adapter="fake", model="fake-embed", version="0")

    @property
    def info(self) -> ProviderInfo:
        return self._info

    @property
    def dimensions(self) -> int:
        return self._dims

    async def embed(self, texts: Sequence[str], *, input_type: Literal["document", "query"] = "document") -> EmbeddingResult:
        vectors = []
        for text in texts:
            digest = hashlib.sha256(text.encode("utf-8")).digest()
            vectors.append(tuple(digest[i] / 255.0 for i in range(self._dims)))
        return EmbeddingResult(vectors=tuple(vectors), info=self._info)


class FakeRerankerProvider(RerankerProvider):
    """Scores by word overlap with the query."""

    def __init__(self) -> None:
        self._info = ProviderInfo(adapter="fake", model="fake-rerank", version="0")

    @property
    def info(self) -> ProviderInfo:
        return self._info

    async def rerank(self, query: str, documents: Sequence[str], *, top_k: Optional[int] = None) -> RerankResult:
        q = set(query.lower().split())
        scored = [RerankItem(index=i, score=float(len(q & set(d.lower().split())))) for i, d in enumerate(documents)]
        scored.sort(key=lambda item: (-item.score, item.index))
        return RerankResult(items=tuple(scored[:top_k] if top_k else scored), info=self._info)


class FakeOCRProvider(OCRProvider):
    """Treats the bytes as UTF-8 text, one page per form feed."""

    def __init__(self) -> None:
        self._info = ProviderInfo(adapter="fake", model="fake-ocr", version="0")

    @property
    def info(self) -> ProviderInfo:
        return self._info

    async def extract(self, content: bytes, *, mime_type: str, languages: Sequence[str] = ()) -> OCRResult:
        pages = tuple(
            OCRPage(page_number=i + 1, text=chunk)
            for i, chunk in enumerate(content.decode("utf-8", errors="replace").split("\f"))
        )
        return OCRResult(pages=pages, info=self._info)
