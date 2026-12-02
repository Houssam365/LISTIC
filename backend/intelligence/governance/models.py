from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime
from enum import Enum
from typing import Optional


class ClaimKind(str, Enum):
    """The four statement kinds; never mixed inside one claim (see ADR 0002)."""

    VERIFIED_FACT = "verified_fact"
    DERIVED_METRIC = "derived_metric"
    AI_INFERENCE = "ai_inference"
    HYPOTHESIS = "hypothesis"


class ConfidenceBand(str, Enum):
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"


@dataclass(frozen=True)
class Evidence:
    """A pointer to a stored record or document passage that supports a claim."""

    entity_type: str
    entity_id: str
    source: str
    url: Optional[str] = None
    passage: Optional[str] = None
    page: Optional[int] = None
    retrieved_at: Optional[datetime] = None


@dataclass(frozen=True)
class Provenance:
    """How a claim was produced. Model fields are set only for model-generated kinds."""

    sources: tuple[str, ...]
    produced_at: Optional[datetime] = None
    transformation: Optional[str] = None
    provider: Optional[str] = None
    model: Optional[str] = None
    prompt_id: Optional[str] = None
    prompt_version: Optional[str] = None
    run_id: Optional[str] = None


@dataclass(frozen=True)
class Confidence:
    band: ConfidenceBand
    value: Optional[float] = None
    method: Optional[str] = None


@dataclass(frozen=True)
class Claim:
    kind: ClaimKind
    text: str
    provenance: Provenance
    evidence: tuple[Evidence, ...] = ()
    counter_evidence: tuple[Evidence, ...] = ()
    confidence: Optional[Confidence] = None
    reasoning_summary: Optional[str] = None
    formula: Optional[str] = None
    validated_by: Optional[str] = None


@dataclass(frozen=True)
class InsufficientEvidence:
    """Returned instead of an answer when the stored data cannot support one."""

    reason: str
    searched: tuple[str, ...] = ()


@dataclass(frozen=True)
class AIOutput:
    """Every AI-facing result is either supported claims or an explicit insufficient-evidence outcome."""

    claims: tuple[Claim, ...] = ()
    insufficient_evidence: Optional[InsufficientEvidence] = None
    notes: tuple[str, ...] = field(default=())
