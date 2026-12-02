"""Read-only identity report: compares stored attributions with evidence-based proposals.

    python -m intelligence.entity_resolution.report [--out report.json]

Nothing is written to the database. Every finding is a proposal for human review.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
from collections import Counter
from typing import Iterable, Mapping

from ..governance import ConfidenceBand
from .duplicates import PersonRecord, find_duplicate_people, find_duplicate_publications
from .matching import (
    AuthorLink,
    Researcher,
    ResearcherIndex,
    alias_conflicts,
    build_alias_map,
    derive_alias_candidates,
    parse_author_entries,
    propose_links,
)

_BAND_RANK = {ConfidenceBand.HIGH: 3, ConfidenceBand.MEDIUM: 2, ConfidenceBand.LOW: 1}


def _strongest(links: list[AuthorLink]) -> AuthorLink:
    return max(links, key=lambda link: _BAND_RANK[link.band])


def build_report(
    researchers: Iterable[Mapping],
    doctorants: Iterable[Mapping],
    publications: Iterable[Mapping],
    sample_size: int = 15,
) -> dict:
    researchers = list(researchers)
    doctorants = list(doctorants)
    pubs = list(publications)

    people = [Researcher(r["_unique_id"], r["name"]) for r in researchers if r.get("_unique_id") and r.get("name")]
    name_of = {p.id: p.name for p in people}
    index = ResearcherIndex(people)

    candidates = derive_alias_candidates(pubs, index)
    conflicts = alias_conflicts(candidates)
    alias_map = build_alias_map(candidates)

    legacy_links = agreed = 0
    legacy_only_samples: list[dict] = []
    legacy_only = 0
    proposed_only_by_band: Counter = Counter()
    proposed_only_by_reason: Counter = Counter()
    proposed_only_samples: dict[str, list[dict]] = {"high": [], "medium": [], "low": []}
    unattributed = recoverable_confident = recoverable_any = 0
    proposed_link_totals: Counter = Counter()

    for doc in pubs:
        legacy = set(doc.get("listic_author_ids") or [])
        entries = parse_author_entries(doc)
        grouped: dict[str, list[AuthorLink]] = {}
        for link in propose_links(entries, index, alias_map):
            grouped.setdefault(link.researcher_id, []).append(link)
            proposed_link_totals[link.band.value] += 1

        legacy_links += len(legacy)
        agreed += len(legacy & grouped.keys())

        for rid in sorted(legacy - grouped.keys()):
            legacy_only += 1
            if len(legacy_only_samples) < sample_size:
                legacy_only_samples.append(
                    {"halId": doc.get("halId_s"), "researcher": name_of.get(rid, rid), "authors": [e.name for e in entries]}
                )

        new_ids = sorted(grouped.keys() - legacy)
        for rid in new_ids:
            best = _strongest(grouped[rid])
            proposed_only_by_band[best.band.value] += 1
            proposed_only_by_reason[best.reason.value] += 1
            bucket = proposed_only_samples[best.band.value]
            if len(bucket) < sample_size:
                bucket.append(
                    {
                        "halId": doc.get("halId_s"),
                        "researcher": name_of.get(rid, rid),
                        "author_string": best.author_name,
                        "reason": best.reason.value,
                        "ambiguous": best.ambiguous,
                    }
                )

        if not legacy:
            unattributed += 1
            bands = {_strongest(links).band for links in grouped.values()}
            if bands:
                recoverable_any += 1
            if bands & {ConfidenceBand.HIGH, ConfidenceBand.MEDIUM}:
                recoverable_confident += 1

    people_records = [PersonRecord("researchers", r["_unique_id"], r["name"], r.get("category")) for r in researchers if r.get("name")]
    people_records += [
        PersonRecord("doctorants", d.get("_unique_id") or str(d.get("_id")), d["name"], d.get("category"))
        for d in doctorants
        if d.get("name")
    ]
    duplicate_people = find_duplicate_people(people_records)
    duplicate_pubs = find_duplicate_publications(pubs)

    return {
        "inputs": {"researchers": len(researchers), "doctorants": len(doctorants), "publications": len(pubs)},
        "attribution": {
            "legacy_links": legacy_links,
            "proposed_links_by_band": dict(proposed_link_totals),
            "agreed": agreed,
            "legacy_only": legacy_only,
            "proposed_only_by_band": dict(proposed_only_by_band),
            "proposed_only_by_reason": dict(proposed_only_by_reason),
            "publications_unattributed_legacy": unattributed,
            "unattributed_recoverable_high_or_medium": recoverable_confident,
            "unattributed_recoverable_any_band": recoverable_any,
            "samples": {"legacy_only": legacy_only_samples, "proposed_only": proposed_only_samples},
        },
        "duplicate_people": [
            {
                "key": g.key,
                "scope": g.scope,
                "members": [{"source": m.source, "id": m.id, "name": m.name, "category": m.category} for m in g.members],
            }
            for g in duplicate_people
        ],
        "hal_alias_candidates": {
            "count": len(candidates),
            "researchers_with_alias": len({c.researcher_id for c in candidates}),
            "conflicts": {pid: sorted(name_of.get(r, r) for r in rids) for pid, rids in conflicts.items()},
            "top": [
                {
                    "researcher": name_of.get(c.researcher_id, c.researcher_id),
                    "hal_person_id": c.person_id,
                    "id_hal": c.id_hal,
                    "support": c.support,
                    "evidence": list(c.evidence_hal_ids),
                }
                for c in candidates[:sample_size]
            ],
        },
        "duplicate_publications": {
            "groups": len(duplicate_pubs),
            "extra_records": sum(len(c.hal_ids) - 1 for c in duplicate_pubs),
            "by_band": dict(Counter(c.band.value for c in duplicate_pubs)),
            "samples": [
                {"title": c.title, "hal_ids": list(c.hal_ids), "reasons": list(c.reasons), "band": c.band.value}
                for c in duplicate_pubs[:sample_size]
            ],
        },
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--mongo-url", default=os.getenv("MONGODB_URL", "mongodb://localhost:27017"))
    parser.add_argument("--db", default="listic_db")
    parser.add_argument("--out", help="write the full JSON report to this path")
    args = parser.parse_args(argv)

    from pymongo import MongoClient

    client = MongoClient(args.mongo_url, serverSelectionTimeoutMS=5000)
    try:
        db = client[args.db]
        report = build_report(
            db.researchers.find({}, {"_id": 0}),
            db.doctorants.find({}, {"_id": 0}),
            db.publications.find({}, {"_id": 0}),
        )
    finally:
        client.close()

    text = json.dumps(report, ensure_ascii=False, indent=2)
    if args.out:
        with open(args.out, "w", encoding="utf-8") as fh:
            fh.write(text)
    else:
        sys.stdout.reconfigure(encoding="utf-8")
        print(text)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
