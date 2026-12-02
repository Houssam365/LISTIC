"""Provider abstractions: feature code depends on these interfaces, never on a vendor SDK."""

from .base import (
    EmbeddingProvider,
    EmbeddingResult,
    GenerationResult,
    Message,
    ModelProvider,
    OCRBlock,
    OCRPage,
    OCRProvider,
    OCRResult,
    ProviderInfo,
    RerankerProvider,
    RerankItem,
    RerankResult,
    Usage,
)
from .config import ProviderKind, ProviderSettings, load_settings
from .errors import ProviderError, ProviderNotConfigured, ProviderUnavailable, UnknownProvider
from .registry import ProviderRegistry, default_registry
from .secrets import EnvSecretProvider, Secret, SecretNotFound, SecretProvider

__all__ = [
    "EmbeddingProvider",
    "EmbeddingResult",
    "EnvSecretProvider",
    "GenerationResult",
    "Message",
    "ModelProvider",
    "OCRBlock",
    "OCRPage",
    "OCRProvider",
    "OCRResult",
    "ProviderError",
    "ProviderInfo",
    "ProviderKind",
    "ProviderNotConfigured",
    "ProviderRegistry",
    "ProviderSettings",
    "ProviderUnavailable",
    "RerankItem",
    "RerankResult",
    "RerankerProvider",
    "Secret",
    "SecretNotFound",
    "SecretProvider",
    "UnknownProvider",
    "Usage",
    "default_registry",
    "load_settings",
]
