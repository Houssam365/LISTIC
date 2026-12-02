from __future__ import annotations

import math
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Collection, Iterable, Mapping, Optional, Sequence

from ..governance import Claim


def recall_at_k(ranked_ids: Sequence[str], relevant_ids: Collection[str], k: int) -> float:
    """Share of relevant ids found in the top k. Undefined (0.0) when nothing is relevant."""
    if not relevant_ids:
        return 0.0
    return len(set(ranked_ids[:k]) & set(relevant_ids)) / len(set(relevant_ids))


def precision_at_k(ranked_ids: Sequence[str], relevant_ids: Collection[str], k: int) -> float:
    top = ranked_ids[:k]
    if not top:
        return 0.0
    return len([i for i in top if i in set(relevant_ids)]) / len(top)


def ndcg_at_k(ranked_ids: Sequence[str], gains: Mapping[str, float], k: int) -> float:
    """Normalised DCG with graded gains (missing id means gain 0)."""

    def dcg(values: Iterable[float]) -> float:
        return sum(g / math.log2(rank + 2) for rank, g in enumerate(values))

    ideal = dcg(sorted(gains.values(), reverse=True)[:k])
    if ideal == 0:
        return 0.0
    return dcg(gains.get(i, 0.0) for i in ranked_ids[:k]) / ideal


def pairwise_precision_recall(
    predicted: Collection[frozenset[str]], truth: Collection[frozenset[str]]
) -> tuple[float, float]:
    """Precision and recall over unordered pairs (e.g. author-identity matches)."""
    predicted_set, truth_set = set(predicted), set(truth)
    hits = len(predicted_set & truth_set)
    precision = hits / len(predicted_set) if predicted_set else 0.0
    recall = hits / len(truth_set) if truth_set else 0.0
    return precision, recall


def citation_coverage(claims: Sequence[Claim]) -> float:
    """Share of claims that cite at least one evidence item; 0.0 for an empty list."""
    if not claims:
        return 0.0
    return sum(1 for c in claims if c.evidence) / len(claims)


def unsupported_claim_rate(supported_labels: Sequence[bool]) -> float:
    """`supported_labels[i]` is a human judgement that claim i is supported by its cited evidence."""
    if not supported_labels:
        return 0.0
    return sum(1 for s in supported_labels if not s) / len(supported_labels)


def percentile(values: Sequence[float], q: float) -> float:
    """Nearest-rank percentile, q in [0, 100]. Used for latency p50/p95."""
    if not values:
        raise ValueError("percentile of empty sequence")
    if not 0 <= q <= 100:
        raise ValueError("q must be within [0, 100]")
    ordered = sorted(values)
    rank = max(1, math.ceil(q / 100 * len(ordered)))
    return ordered[rank - 1]


@dataclass(frozen=True)
class EvalRun:
    """One evaluation execution; stored under .github/memory/evaluations/ after review."""

    name: str
    dataset: str
    dataset_version: str
    metrics: Mapping[str, float]
    provider: Optional[str] = None
    model: Optional[str] = None
    prompt_version: Optional[str] = None
    created_at: datetime = field(default_factory=lambda: datetime.now(timezone.utc))
