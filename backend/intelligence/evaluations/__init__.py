"""Evaluation metrics and run records. Datasets do not exist yet; see datasets/README.md."""

from .metrics import (
    EvalRun,
    citation_coverage,
    ndcg_at_k,
    pairwise_precision_recall,
    percentile,
    precision_at_k,
    recall_at_k,
    unsupported_claim_rate,
)

__all__ = [
    "EvalRun",
    "citation_coverage",
    "ndcg_at_k",
    "pairwise_precision_recall",
    "percentile",
    "precision_at_k",
    "recall_at_k",
    "unsupported_claim_rate",
]
