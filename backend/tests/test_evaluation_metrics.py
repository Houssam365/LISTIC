import math

import pytest

from intelligence.evaluations import (
    citation_coverage,
    ndcg_at_k,
    pairwise_precision_recall,
    percentile,
    precision_at_k,
    recall_at_k,
    unsupported_claim_rate,
)
from intelligence.governance import Claim, ClaimKind, Evidence, Provenance


def test_recall_and_precision():
    ranked = ["a", "b", "c", "d"]
    assert recall_at_k(ranked, {"a", "d", "z"}, 2) == pytest.approx(1 / 3)
    assert precision_at_k(ranked, {"a", "d"}, 2) == 0.5
    assert recall_at_k(ranked, set(), 3) == 0.0
    assert precision_at_k([], {"a"}, 3) == 0.0


def test_ndcg_perfect_and_degraded():
    gains = {"a": 3.0, "b": 2.0, "c": 0.0}
    assert ndcg_at_k(["a", "b", "c"], gains, 3) == pytest.approx(1.0)
    worse = ndcg_at_k(["c", "b", "a"], gains, 3)
    assert 0 < worse < 1
    assert ndcg_at_k(["a"], {}, 3) == 0.0
    expected_dcg = 2.0 / math.log2(2) + 3.0 / math.log2(3)
    expected_ideal = 3.0 / math.log2(2) + 2.0 / math.log2(3)
    assert ndcg_at_k(["b", "a"], gains, 2) == pytest.approx(expected_dcg / expected_ideal)


def test_pairwise_precision_recall():
    truth = {frozenset({"x", "y"}), frozenset({"p", "q"})}
    predicted = {frozenset({"y", "x"}), frozenset({"p", "z"})}
    assert pairwise_precision_recall(predicted, truth) == (0.5, 0.5)
    assert pairwise_precision_recall(set(), truth) == (0.0, 0.0)


def test_citation_coverage_and_unsupported_rate():
    prov = Provenance(sources=("hal",))
    cited = Claim(kind=ClaimKind.VERIFIED_FACT, text="t", provenance=prov, evidence=(Evidence("publication", "1", "hal"),))
    bare = Claim(kind=ClaimKind.HYPOTHESIS, text="t", provenance=prov)
    assert citation_coverage([cited, bare]) == 0.5
    assert citation_coverage([]) == 0.0
    assert unsupported_claim_rate([True, True, False, True]) == 0.25
    assert unsupported_claim_rate([]) == 0.0


def test_percentile_nearest_rank():
    values = [10, 20, 30, 40, 50]
    assert percentile(values, 50) == 30
    assert percentile(values, 95) == 50
    assert percentile(values, 0) == 10
    with pytest.raises(ValueError):
        percentile([], 50)
    with pytest.raises(ValueError):
        percentile(values, 101)
