from __future__ import annotations

import json
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Mapping

from ..retrieval.base import Retriever, SearchQuery
from .metrics import EvalRun, ndcg_at_k, percentile, precision_at_k, recall_at_k


@dataclass(frozen=True)
class RetrievalCase:
    id: str
    query: str
    relevant: Mapping[str, float]  # entity id -> graded gain; empty means the query is unanswerable
    annotator: str


def load_cases(path: Path) -> list[RetrievalCase]:
    """Cases must be written by a named lab member; an unanswerable query has an empty `relevant`."""
    cases = []
    for number, line in enumerate(Path(path).read_text(encoding="utf-8").splitlines(), start=1):
        if not line.strip():
            continue
        raw = json.loads(line)
        for key in ("id", "query", "relevant", "annotator"):
            if key not in raw:
                raise ValueError(f"{path}:{number}: missing '{key}'")
        if not str(raw["annotator"]).strip():
            raise ValueError(f"{path}:{number}: annotator must name a lab member")
        cases.append(RetrievalCase(raw["id"], raw["query"], {k: float(v) for k, v in raw["relevant"].items()}, raw["annotator"]))
    if len({c.id for c in cases}) != len(cases):
        raise ValueError(f"{path}: duplicate case ids")
    return cases


async def evaluate_retriever(
    retriever: Retriever, cases: list[RetrievalCase], name: str, dataset: str, dataset_version: str, k: int = 10
) -> EvalRun:
    """Mean recall, precision and nDCG at k over answerable cases; abstention over unanswerable ones."""
    recalls, precisions, ndcgs, latencies_ms = [], [], [], []
    abstained = unanswerable = 0
    for case in cases:
        started = time.perf_counter()
        hits = await retriever.search(SearchQuery(case.query, limit=k))
        latencies_ms.append((time.perf_counter() - started) * 1000)
        ranked = [h.entity_id for h in hits]
        if not case.relevant:
            unanswerable += 1
            abstained += 0 if ranked else 1
            continue
        relevant = {i for i, gain in case.relevant.items() if gain > 0}
        recalls.append(recall_at_k(ranked, relevant, k))
        precisions.append(precision_at_k(ranked, relevant, k))
        ndcgs.append(ndcg_at_k(ranked, case.relevant, k))

    def mean(values: list[float]) -> float:
        return sum(values) / len(values) if values else 0.0

    metrics = {
        f"recall@{k}": mean(recalls),
        f"precision@{k}": mean(precisions),
        f"ndcg@{k}": mean(ndcgs),
        "answerable_cases": float(len(recalls)),
        "unanswerable_cases": float(unanswerable),
        "correct_abstention_rate": abstained / unanswerable if unanswerable else 0.0,
        "latency_ms_p50": percentile(latencies_ms, 50) if latencies_ms else 0.0,
        "latency_ms_p95": percentile(latencies_ms, 95) if latencies_ms else 0.0,
    }
    return EvalRun(name=name, dataset=dataset, dataset_version=dataset_version, metrics=metrics)
