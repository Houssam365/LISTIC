"""Run the BM25 baseline on the local publications collection (read-only).

    python -m intelligence.evaluations.lexical_baseline --query "SAR interferometry" [--limit 5]
    python -m intelligence.evaluations.lexical_baseline --dataset retrieval.v1.jsonl --version v1 [--k 10]
"""
from __future__ import annotations

import argparse
import asyncio
import json
import os
import re
import sys
from pathlib import Path

from ..retrieval import LexicalRetriever, SearchQuery, Bm25Index, publication_documents
from .runner import evaluate_retriever, load_cases


def _load_index(mongo_url: str, db_name: str) -> Bm25Index:
    from pymongo import MongoClient

    client = MongoClient(mongo_url, serverSelectionTimeoutMS=5000)
    try:
        projection = {"_id": 0, "halId_s": 1, "title_s": 1, "keyword_s": 1, "abstract_s": 1, "authFullName_s": 1, "uri_s": 1, "last_synced": 1}
        return Bm25Index(publication_documents(client[db_name].publications.find({}, projection)))
    finally:
        client.close()


async def _run(args: argparse.Namespace) -> dict:
    index = _load_index(args.mongo_url, args.db)
    retriever = LexicalRetriever(index, args.min_coverage)
    if args.query:
        hits = await retriever.search(SearchQuery(args.query, limit=args.limit))
        titles = {d.entity_id: d.passage for d in index.documents}
        return {
            "documents": len(index),
            "query": args.query,
            "hits": [
                {"id": h.entity_id, "score": round(h.score, 3), "matched": list(h.matched_terms), "title": titles[h.entity_id], "url": h.evidence[0].url}
                for h in hits
            ],
        }
    cases = load_cases(Path(args.dataset))
    run = await evaluate_retriever(retriever, cases, "bm25-baseline", Path(args.dataset).name, args.version, k=args.k)
    return {"documents": len(index), "cases": len(cases), "dataset": run.dataset, "version": run.dataset_version, "metrics": dict(run.metrics)}


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--mongo-url", default=os.getenv("MONGODB_URL", "mongodb://localhost:27017"))
    parser.add_argument("--db", default="listic_db")
    parser.add_argument("--query")
    parser.add_argument("--limit", type=int, default=5)
    parser.add_argument("--dataset")
    parser.add_argument("--version", default="v1")
    parser.add_argument("--k", type=int, default=10)
    parser.add_argument("--min-coverage", type=float, default=0.0, help="share of query terms a hit must match")
    parser.add_argument("--out", help="write JSON here instead of stdout")
    args = parser.parse_args(argv)
    if bool(args.query) == bool(args.dataset):
        parser.error("give exactly one of --query or --dataset")
    if args.dataset and not re.search(r"\.v\d+\.jsonl$", args.dataset):
        parser.error("dataset files are named <task>.v<N>.jsonl")

    text = json.dumps(asyncio.run(_run(args)), ensure_ascii=False, indent=2)
    if args.out:
        Path(args.out).write_text(text, encoding="utf-8")
    else:
        sys.stdout.reconfigure(encoding="utf-8")
        print(text)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
