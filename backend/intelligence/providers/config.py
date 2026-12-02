from __future__ import annotations

import os
from dataclasses import dataclass, field
from enum import Enum
from typing import Mapping, Optional

from .errors import ProviderNotConfigured


class ProviderKind(str, Enum):
    MODEL = "model"
    EMBEDDING = "embedding"
    OCR = "ocr"
    RERANKER = "reranker"


@dataclass(frozen=True)
class ProviderSettings:
    """Non-secret settings. Credentials come from a SecretProvider, never from here."""

    kind: ProviderKind
    adapter: str
    model: str
    options: Mapping[str, str] = field(default_factory=dict)


def load_settings(kind: ProviderKind, env: Optional[Mapping[str, str]] = None) -> ProviderSettings:
    """Read LISTIC_AI_<KIND>_PROVIDER, LISTIC_AI_<KIND>_MODEL and LISTIC_AI_<KIND>_OPT_<NAME>."""
    source = env if env is not None else os.environ
    prefix = f"LISTIC_AI_{kind.name}_"
    adapter = source.get(f"{prefix}PROVIDER")
    model = source.get(f"{prefix}MODEL")
    if not adapter or not model:
        raise ProviderNotConfigured(f"{prefix}PROVIDER and {prefix}MODEL must be set")
    opt_prefix = f"{prefix}OPT_"
    options = {k[len(opt_prefix):].lower(): v for k, v in source.items() if k.startswith(opt_prefix)}
    return ProviderSettings(kind=kind, adapter=adapter.lower(), model=model, options=options)
