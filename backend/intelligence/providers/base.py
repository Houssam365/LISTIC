from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Literal, Mapping, Optional, Sequence


@dataclass(frozen=True)
class ProviderInfo:
    """Identity of the adapter and model behind a call; recorded in provenance and audit logs."""

    adapter: str
    model: str
    version: Optional[str] = None
    capabilities: frozenset[str] = frozenset()


@dataclass(frozen=True)
class Usage:
    input_tokens: int = 0
    output_tokens: int = 0
    cost_usd: Optional[float] = None
    latency_ms: Optional[float] = None


@dataclass(frozen=True)
class Message:
    role: Literal["system", "user", "assistant"]
    content: str


@dataclass(frozen=True)
class GenerationResult:
    text: str
    info: ProviderInfo
    usage: Usage = field(default_factory=Usage)
    structured: Optional[Mapping[str, object]] = None


class ModelProvider(ABC):
    """Text/structured generation. Feature code must depend on this, never on a vendor SDK."""

    @property
    @abstractmethod
    def info(self) -> ProviderInfo: ...

    @abstractmethod
    async def generate(
        self,
        messages: Sequence[Message],
        *,
        max_tokens: int = 1024,
        temperature: float = 0.0,
        response_schema: Optional[Mapping[str, object]] = None,
    ) -> GenerationResult:
        """When response_schema is given, adapters must return validated JSON in `structured`."""


@dataclass(frozen=True)
class EmbeddingResult:
    vectors: tuple[tuple[float, ...], ...]
    info: ProviderInfo
    usage: Usage = field(default_factory=Usage)


class EmbeddingProvider(ABC):
    @property
    @abstractmethod
    def info(self) -> ProviderInfo: ...

    @property
    @abstractmethod
    def dimensions(self) -> int: ...

    @abstractmethod
    async def embed(
        self,
        texts: Sequence[str],
        *,
        input_type: Literal["document", "query"] = "document",
    ) -> EmbeddingResult: ...


@dataclass(frozen=True)
class OCRBlock:
    text: str
    bbox: Optional[tuple[float, float, float, float]] = None


@dataclass(frozen=True)
class OCRPage:
    page_number: int
    text: str
    blocks: tuple[OCRBlock, ...] = ()


@dataclass(frozen=True)
class OCRResult:
    pages: tuple[OCRPage, ...]
    info: ProviderInfo
    usage: Usage = field(default_factory=Usage)


class OCRProvider(ABC):
    @property
    @abstractmethod
    def info(self) -> ProviderInfo: ...

    @abstractmethod
    async def extract(
        self,
        content: bytes,
        *,
        mime_type: str,
        languages: Sequence[str] = (),
    ) -> OCRResult:
        """Page numbers are 1-based and must be preserved for page-level citations."""


@dataclass(frozen=True)
class RerankItem:
    index: int
    score: float


@dataclass(frozen=True)
class RerankResult:
    items: tuple[RerankItem, ...]
    info: ProviderInfo
    usage: Usage = field(default_factory=Usage)


class RerankerProvider(ABC):
    @property
    @abstractmethod
    def info(self) -> ProviderInfo: ...

    @abstractmethod
    async def rerank(
        self,
        query: str,
        documents: Sequence[str],
        *,
        top_k: Optional[int] = None,
    ) -> RerankResult:
        """`items[i].index` refers to the position in `documents`; sorted by descending score."""
