import asyncio
from dataclasses import replace

import pytest

from intelligence.governance import (
    AIOutput,
    Claim,
    ClaimKind,
    Confidence,
    ConfidenceBand,
    Evidence,
    GovernanceError,
    InMemoryQuotaTracker,
    InsufficientEvidence,
    Provenance,
    QuotaExceeded,
    QuotaPolicy,
    claim_problems,
    ensure_valid_output,
)
from intelligence.retrieval import SearchHit

EVIDENCE = Evidence(entity_type="publication", entity_id="p1", source="hal")
SOURCE_PROV = Provenance(sources=("hal",))
MODEL_PROV = Provenance(sources=("hal",), provider="fake", model="m1", prompt_id="topic.v1")


def fact(**kw):
    return Claim(kind=ClaimKind.VERIFIED_FACT, text="A authored P", provenance=SOURCE_PROV, evidence=(EVIDENCE,), **kw)


def inference(**kw):
    base = dict(
        kind=ClaimKind.AI_INFERENCE,
        text="A works on topic T",
        provenance=MODEL_PROV,
        evidence=(EVIDENCE,),
        confidence=Confidence(ConfidenceBand.MEDIUM),
        reasoning_summary="Three publications share the topic.",
    )
    base.update(kw)
    return Claim(**base)


def test_valid_claims_pass():
    assert claim_problems(fact()) == []
    assert claim_problems(inference()) == []


def test_verified_fact_needs_evidence_and_must_not_be_model_generated():
    assert claim_problems(replace(fact(), evidence=()))
    assert claim_problems(replace(fact(), provenance=MODEL_PROV))


def test_derived_metric_needs_formula():
    metric = Claim(kind=ClaimKind.DERIVED_METRIC, text="12 publications", provenance=SOURCE_PROV, evidence=(EVIDENCE,))
    assert any("formula" in p for p in claim_problems(metric))
    assert claim_problems(replace(metric, formula="count(publications where author=A)")) == []


def test_ai_inference_needs_evidence_confidence_reasoning_and_prompt():
    assert claim_problems(inference(evidence=()))
    assert claim_problems(inference(confidence=None))
    assert claim_problems(inference(reasoning_summary=" "))
    assert claim_problems(inference(provenance=Provenance(sources=("hal",), provider="fake", model="m1")))


def test_hypothesis_may_lack_evidence_but_not_rationale():
    hyp = Claim(
        kind=ClaimKind.HYPOTHESIS,
        text="A and B could collaborate",
        provenance=Provenance(sources=("hal",), provider="fake", model="m1"),
        confidence=Confidence(ConfidenceBand.LOW),
        reasoning_summary="Adjacent topics, no shared publications.",
    )
    assert claim_problems(hyp) == []
    assert claim_problems(replace(hyp, reasoning_summary=None))


def test_validated_by_rejected_on_facts():
    assert claim_problems(fact(validated_by="reviewer"))


def test_output_requires_claims_or_insufficient_evidence_not_both():
    with pytest.raises(GovernanceError):
        ensure_valid_output(AIOutput())
    with pytest.raises(GovernanceError):
        ensure_valid_output(AIOutput(claims=(fact(),), insufficient_evidence=InsufficientEvidence(reason="x")))
    ensure_valid_output(AIOutput(insufficient_evidence=InsufficientEvidence(reason="no abstracts stored")))
    ensure_valid_output(AIOutput(claims=(fact(),)))


def test_search_hit_requires_evidence():
    with pytest.raises(ValueError):
        SearchHit(entity_type="publication", entity_id="p1", score=0.5, evidence=())
    SearchHit(entity_type="publication", entity_id="p1", score=0.5, evidence=(EVIDENCE,))


def test_quota_limits_requests_and_cost():
    now = [0.0]
    tracker = InMemoryQuotaTracker(QuotaPolicy(max_requests=2, window_seconds=10, max_cost_usd=1.0), clock=lambda: now[0])
    tracker.consume("u", 0.4)
    tracker.consume("u", 0.4)
    with pytest.raises(QuotaExceeded):
        tracker.consume("u")
    now[0] = 11.0
    with pytest.raises(QuotaExceeded):
        tracker.consume("u", 1.5)
    tracker.consume("u", 0.5)
    tracker.consume("other")


def test_async_smoke_via_fakes():
    from intelligence.providers.testing import FakeEmbeddingProvider

    result = asyncio.run(FakeEmbeddingProvider(4).embed(["a", "a", "b"]))
    assert result.vectors[0] == result.vectors[1] != result.vectors[2]
