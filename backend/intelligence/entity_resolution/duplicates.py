from __future__ import annotations

from collections import defaultdict
from dataclasses import dataclass
from typing import Iterable, Mapping, Optional

from ..governance import ConfidenceBand
from .matching import parse_author_entries
from .names import name_tokens, normalize_title

MIN_TITLE_LENGTH = 15  # shorter normalised titles ("Editorial", "Preface") are too generic to group on


@dataclass(frozen=True)
class PersonRecord:
    source: str  # collection name
    id: str
    name: str
    category: Optional[str] = None


@dataclass(frozen=True)
class DuplicatePeopleGroup:
    key: str
    members: tuple[PersonRecord, ...]
    scope: str  # "within_collection" | "across_collections"


@dataclass(frozen=True)
class PublicationRef:
    hal_id: str
    title_key: str
    year: Optional[int]
    doc_type: Optional[str]
    doi: Optional[str]
    author_keys: frozenset[str]


@dataclass(frozen=True)
class DuplicateCandidate:
    """A group of HAL records that may describe one work. Proposal only, never merged automatically."""

    title: str
    hal_ids: tuple[str, ...]
    reasons: tuple[str, ...]
    band: ConfidenceBand


def find_duplicate_people(records: Iterable[PersonRecord]) -> list[DuplicatePeopleGroup]:
    groups: dict[frozenset[str], list[PersonRecord]] = defaultdict(list)
    for record in records:
        tokens = name_tokens(record.name)
        if tokens:
            groups[tokens].append(record)
    result = []
    for tokens, members in groups.items():
        if len(members) < 2:
            continue
        scope = "within_collection" if len({m.source for m in members}) == 1 else "across_collections"
        result.append(DuplicatePeopleGroup(" ".join(sorted(tokens)), tuple(members), scope))
    return sorted(result, key=lambda g: g.key)


def publication_ref(doc: Mapping) -> Optional[PublicationRef]:
    hal_id = doc.get("halId_s")
    title_key = normalize_title(doc.get("title_s"))
    if not hal_id or not title_key:
        return None
    doi = doc.get("doiId_s")
    year = doc.get("producedDateY_i")
    return PublicationRef(
        hal_id=hal_id,
        title_key=title_key,
        year=year if isinstance(year, int) else None,
        doc_type=doc.get("docType_s"),
        doi=doi.strip().lower() if isinstance(doi, str) and doi.strip() else None,
        author_keys=frozenset(" ".join(sorted(name_tokens(e.name))) for e in parse_author_entries(doc)),
    )


def _author_overlap(refs: list[PublicationRef]) -> float:
    sets = [r.author_keys for r in refs if r.author_keys]
    if len(sets) < len(refs):
        return 0.0
    union = frozenset().union(*sets)
    return len(frozenset.intersection(*sets)) / len(union) if union else 0.0


def _classify(refs: list[PublicationRef]) -> tuple[tuple[str, ...], ConfidenceBand]:
    reasons = ["same_title"]
    dois = [r.doi for r in refs]
    years = [r.year for r in refs if r.year is not None]
    span = (max(years) - min(years)) if len(years) == len(refs) else None
    overlap = _author_overlap(refs) >= 0.5
    different_doi = all(dois) and len(set(dois)) > 1

    if all(dois) and not different_doi:
        reasons.append("same_doi")
    if different_doi:
        reasons.append("different_doi")
    if span == 0:
        reasons.append("same_year")
    elif span == 1:
        reasons.append("adjacent_year")
    elif span is not None:
        reasons.append("year_gap")
    if overlap:
        reasons.append("author_overlap")
    if len({r.doc_type for r in refs}) > 1:
        reasons.append("different_doc_type")

    if different_doi:
        band = ConfidenceBand.LOW
    elif "same_doi" in reasons or (span == 0 and overlap):
        band = ConfidenceBand.HIGH
    elif (span is not None and span <= 1 and overlap) or span == 0:
        band = ConfidenceBand.MEDIUM
    else:
        band = ConfidenceBand.LOW
    return tuple(reasons), band


def find_duplicate_publications(docs: Iterable[Mapping]) -> list[DuplicateCandidate]:
    by_title: dict[str, dict[str, PublicationRef]] = defaultdict(dict)
    for doc in docs:
        ref = publication_ref(doc)
        if ref and len(ref.title_key) >= MIN_TITLE_LENGTH:
            by_title[ref.title_key][ref.hal_id] = ref
    candidates = []
    for title_key, members in by_title.items():
        if len(members) < 2:
            continue
        refs = sorted(members.values(), key=lambda r: r.hal_id)
        reasons, band = _classify(refs)
        candidates.append(DuplicateCandidate(title_key, tuple(r.hal_id for r in refs), reasons, band))
    return sorted(candidates, key=lambda c: (c.band.value, c.title))
