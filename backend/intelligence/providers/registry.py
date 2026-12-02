from __future__ import annotations

from typing import Any, Callable, Mapping, Optional

from .base import EmbeddingProvider, ModelProvider, OCRProvider, RerankerProvider
from .config import ProviderKind, ProviderSettings, load_settings
from .errors import UnknownProvider
from .secrets import EnvSecretProvider, SecretProvider

ProviderFactory = Callable[[ProviderSettings, SecretProvider], Any]

_EXPECTED_TYPE = {
    ProviderKind.MODEL: ModelProvider,
    ProviderKind.EMBEDDING: EmbeddingProvider,
    ProviderKind.OCR: OCRProvider,
    ProviderKind.RERANKER: RerankerProvider,
}


class ProviderRegistry:
    """Maps (kind, adapter name) to a factory. Vendor adapters register themselves here;
    feature code only asks the registry for an abstract provider."""

    def __init__(self) -> None:
        self._factories: dict[tuple[ProviderKind, str], ProviderFactory] = {}

    def register(self, kind: ProviderKind, adapter: str, factory: ProviderFactory) -> None:
        key = (kind, adapter.lower())
        if key in self._factories:
            raise ValueError(f"adapter already registered: {kind.value}/{adapter}")
        self._factories[key] = factory

    def available(self, kind: ProviderKind) -> list[str]:
        return sorted(name for (k, name) in self._factories if k == kind)

    def create(self, settings: ProviderSettings, secrets: SecretProvider) -> Any:
        factory = self._factories.get((settings.kind, settings.adapter))
        if factory is None:
            raise UnknownProvider(
                f"no {settings.kind.value} adapter '{settings.adapter}'; available: {self.available(settings.kind)}"
            )
        provider = factory(settings, secrets)
        expected = _EXPECTED_TYPE[settings.kind]
        if not isinstance(provider, expected):
            raise TypeError(f"adapter '{settings.adapter}' did not return a {expected.__name__}")
        return provider

    def create_from_env(
        self,
        kind: ProviderKind,
        *,
        secrets: Optional[SecretProvider] = None,
        env: Optional[Mapping[str, str]] = None,
    ) -> Any:
        settings = load_settings(kind, env)
        return self.create(settings, secrets or EnvSecretProvider(env))


# Empty on purpose: vendor adapters are added explicitly by the application bootstrap.
default_registry = ProviderRegistry()
