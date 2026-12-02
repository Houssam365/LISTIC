import asyncio

import pytest

from intelligence.providers import (
    EmbeddingProvider,
    Message,
    ModelProvider,
    OCRProvider,
    ProviderKind,
    ProviderNotConfigured,
    ProviderRegistry,
    RerankerProvider,
    Secret,
    SecretNotFound,
    UnknownProvider,
    default_registry,
    load_settings,
)
from intelligence.providers.secrets import EnvSecretProvider
from intelligence.providers.testing import (
    FakeEmbeddingProvider,
    FakeModelProvider,
    FakeOCRProvider,
    FakeRerankerProvider,
)


def build_registry() -> ProviderRegistry:
    registry = ProviderRegistry()
    registry.register(ProviderKind.MODEL, "fake", lambda s, sec: FakeModelProvider())
    registry.register(ProviderKind.EMBEDDING, "fake", lambda s, sec: FakeEmbeddingProvider())
    registry.register(ProviderKind.OCR, "fake", lambda s, sec: FakeOCRProvider())
    registry.register(ProviderKind.RERANKER, "fake", lambda s, sec: FakeRerankerProvider())
    return registry


def test_default_registry_is_empty():
    assert all(default_registry.available(kind) == [] for kind in ProviderKind)


def test_create_from_env_returns_abstract_types():
    env = {f"LISTIC_AI_{k.name}_{f}": v for k in ProviderKind for f, v in (("PROVIDER", "Fake"), ("MODEL", "x"))}
    registry = build_registry()
    expected = {
        ProviderKind.MODEL: ModelProvider,
        ProviderKind.EMBEDDING: EmbeddingProvider,
        ProviderKind.OCR: OCRProvider,
        ProviderKind.RERANKER: RerankerProvider,
    }
    for kind, abstract in expected.items():
        assert isinstance(registry.create_from_env(kind, env=env), abstract)


def test_missing_settings_and_unknown_adapter():
    with pytest.raises(ProviderNotConfigured):
        load_settings(ProviderKind.MODEL, {})
    env = {"LISTIC_AI_MODEL_PROVIDER": "nope", "LISTIC_AI_MODEL_MODEL": "x"}
    with pytest.raises(UnknownProvider):
        build_registry().create_from_env(ProviderKind.MODEL, env=env)


def test_options_loaded_and_duplicate_registration_rejected():
    env = {
        "LISTIC_AI_MODEL_PROVIDER": "fake",
        "LISTIC_AI_MODEL_MODEL": "x",
        "LISTIC_AI_MODEL_OPT_BASE_URL": "http://localhost:11434",
    }
    assert load_settings(ProviderKind.MODEL, env).options == {"base_url": "http://localhost:11434"}
    with pytest.raises(ValueError):
        build_registry().register(ProviderKind.MODEL, "FAKE", lambda s, sec: FakeModelProvider())


def test_wrong_factory_type_is_rejected():
    registry = ProviderRegistry()
    registry.register(ProviderKind.MODEL, "bad", lambda s, sec: FakeEmbeddingProvider())
    env = {"LISTIC_AI_MODEL_PROVIDER": "bad", "LISTIC_AI_MODEL_MODEL": "x"}
    with pytest.raises(TypeError):
        registry.create_from_env(ProviderKind.MODEL, env=env)


def test_secret_is_masked_and_env_provider_reads_value():
    secret = Secret("api", "sk-very-secret")
    assert "sk-very-secret" not in repr(secret) and "sk-very-secret" not in str(secret)
    provider = EnvSecretProvider({"LISTIC_AI_SECRET_OPENAI_KEY": "abc"})
    assert provider.get("openai_key").reveal() == "abc"
    with pytest.raises(SecretNotFound) as excinfo:
        provider.get("missing")
    assert "abc" not in str(excinfo.value)


def test_fake_providers_follow_the_contracts():
    async def run():
        model = FakeModelProvider(reply="hi", structured={"a": 1})
        plain = await model.generate([Message("user", "x")])
        structured = await model.generate([Message("user", "x")], response_schema={"type": "object"})
        assert plain.structured is None and structured.structured == {"a": 1}

        rerank = await FakeRerankerProvider().rerank("graph theory", ["cooking", "graph theory notes"], top_k=1)
        assert [item.index for item in rerank.items] == [1]

        ocr = await FakeOCRProvider().extract(b"page one\fpage two", mime_type="application/pdf")
        assert [p.page_number for p in ocr.pages] == [1, 2]

    asyncio.run(run())
