from __future__ import annotations

from collections import Counter, defaultdict
from dataclasses import dataclass
from enum import Enum
from typing import Iterable, Mapping, Optional, Sequence

from ..governance import ConfidenceBand
from .names import name_tokens, normalize_text

FACET_SEP = "_FacetSep_"
NO_HAL_PERSON = "0"  # HAL uses person id 0 for authors without a HAL profile; shared by unrelated people


class MatchReason(str, Enum):
    EXACT_NAME = "exact_name"
    HAL_PERSON_ID = "hal_person_id"
    PARTIAL_NAME = "partial_name"
    INITIAL_VARIANT = "initial_variant"


@dataclass(frozen=True)
class Researcher:
    id: str
    name: str


@dataclass(frozen=True)
class AuthorEntry:
    name: str
    person_id: Optional[str] = None
    id_hal: Optional[str] = None


@dataclass(frozen=True)
class AuthorLink:
    """A proposed publication-author to researcher link. Never written without human validation."""

    researcher_id: str
    author_name: str
    reason: MatchReason
    band: ConfidenceBand
    ambiguous: bool = False
    person_id: Optional[str] = None


@dataclass(frozen=True)
class AliasCandidate:
    """HAL person id observed on records whose author name equals the researcher's name."""

    researcher_id: str
    person_id: str
    id_hal: Optional[str]
    support: int
    evidence_hal_ids: tuple[str, ...]


def parse_author_entries(doc: Mapping) -> list[AuthorEntry]:
    """Authors of a HAL record, with HAL person id and idHal when the paired field is present."""
    entries: list[AuthorEntry] = []
    paired = doc.get("authFullNamePersonIDIDHal_fs") or []
    if isinstance(paired, str):
        paired = [paired]
    for item in paired:
        parts = item.split(FACET_SEP)
        name = parts[0].strip()
        if not name:
            continue
        person_id = parts[1].strip() if len(parts) > 1 and parts[1].strip() not in ("", NO_HAL_PERSON) else None
        id_hal = parts[2].strip() if len(parts) > 2 and parts[2].strip() else None
        entries.append(AuthorEntry(name, person_id, id_hal))

    names = doc.get("authFullName_s") or []
    if isinstance(names, str):
        names = [names]
    known = {normalize_text(e.name) for e in entries}
    for name in names:
        if name and name.strip() and normalize_text(name) not in known:
            entries.append(AuthorEntry(name.strip()))
    return entries


class ResearcherIndex:
    def __init__(self, researchers: Iterable[Researcher]) -> None:
        self.by_tokens: dict[frozenset[str], list[Researcher]] = defaultdict(list)
        self.by_token: dict[str, list[Researcher]] = defaultdict(list)
        self.tokens_of: dict[str, frozenset[str]] = {}
        for r in researchers:
            tokens = name_tokens(r.name)
            if not tokens:
                continue
            self.tokens_of[r.id] = tokens
            self.by_tokens[tokens].append(r)
            for token in tokens:
                self.by_token[token].append(r)


def _variant_reason(author: frozenset[str], researcher: frozenset[str]) -> Optional[MatchReason]:
    shared = author & researcher
    if not shared or author == researcher:
        return None
    only_author, only_researcher = author - shared, researcher - shared
    initials = bool(only_author) and all(
        len(t) == 1 and any(r.startswith(t) for r in only_researcher) for t in only_author
    )
    if initials and any(len(t) > 1 for t in shared):
        return MatchReason.INITIAL_VARIANT
    if len(shared) >= 2 and (not only_author or not only_researcher):
        return MatchReason.PARTIAL_NAME
    return None


def propose_links(
    entries: Sequence[AuthorEntry],
    index: ResearcherIndex,
    alias_map: Optional[Mapping[str, frozenset[str]]] = None,
) -> list[AuthorLink]:
    """Strongest evidence wins per author: exact name, then HAL person id alias, then name variants."""
    alias_map = alias_map or {}
    links: list[AuthorLink] = []
    for entry in entries:
        tokens = name_tokens(entry.name)
        if not tokens:
            continue

        exact = index.by_tokens.get(tokens, [])
        if exact:
            ambiguous = len(exact) > 1  # duplicate researcher records share one name
            band = ConfidenceBand.MEDIUM if ambiguous else ConfidenceBand.HIGH
            links += [
                AuthorLink(r.id, entry.name, MatchReason.EXACT_NAME, band, ambiguous, entry.person_id) for r in exact
            ]
            continue

        via_alias = alias_map.get(entry.person_id, frozenset()) if entry.person_id else frozenset()
        if via_alias:
            links += [
                AuthorLink(rid, entry.name, MatchReason.HAL_PERSON_ID, ConfidenceBand.MEDIUM, False, entry.person_id)
                for rid in sorted(via_alias)
            ]
            continue

        variants: dict[str, MatchReason] = {}
        for token in tokens:
            for r in index.by_token.get(token, []):
                if r.id not in variants:
                    reason = _variant_reason(tokens, index.tokens_of[r.id])
                    if reason:
                        variants[r.id] = reason
        ambiguous = len(variants) > 1
        links += [
            AuthorLink(rid, entry.name, reason, ConfidenceBand.LOW, ambiguous, entry.person_id)
            for rid, reason in sorted(variants.items())
        ]
    return links


def high_confidence_links(doc: Mapping, index: ResearcherIndex) -> list[AuthorLink]:
    """Unambiguous exact-name links only: the subset safe to store without human review."""
    return [link for link in propose_links(parse_author_entries(doc), index) if link.band is ConfidenceBand.HIGH]


def derive_alias_candidates(
    docs: Iterable[Mapping], index: ResearcherIndex, min_support: int = 2
) -> list[AliasCandidate]:
    hal_ids: dict[tuple[str, str], list[str]] = defaultdict(list)
    id_hals: dict[tuple[str, str], Counter] = defaultdict(Counter)
    for doc in docs:
        hal_id = doc.get("halId_s")
        for entry in parse_author_entries(doc):
            if not entry.person_id:
                continue
            for r in index.by_tokens.get(name_tokens(entry.name), []):
                key = (r.id, entry.person_id)
                hal_ids[key].append(hal_id)
                if entry.id_hal:
                    id_hals[key][entry.id_hal] += 1
    candidates = [
        AliasCandidate(
            researcher_id=rid,
            person_id=pid,
            id_hal=id_hals[(rid, pid)].most_common(1)[0][0] if id_hals[(rid, pid)] else None,
            support=len(ids),
            evidence_hal_ids=tuple(ids[:5]),
        )
        for (rid, pid), ids in hal_ids.items()
        if len(ids) >= min_support
    ]
    return sorted(candidates, key=lambda c: (-c.support, c.researcher_id))


def alias_conflicts(candidates: Iterable[AliasCandidate]) -> dict[str, frozenset[str]]:
    """HAL person ids claimed by several researcher records (namesakes or duplicate records)."""
    owners: dict[str, set[str]] = defaultdict(set)
    for c in candidates:
        owners[c.person_id].add(c.researcher_id)
    return {pid: frozenset(rids) for pid, rids in owners.items() if len(rids) > 1}


def build_alias_map(candidates: Sequence[AliasCandidate]) -> dict[str, frozenset[str]]:
    """person id -> researcher ids, excluding conflicted ids so ambiguous aliases are never used."""
    conflicted = alias_conflicts(candidates)
    owners: dict[str, set[str]] = defaultdict(set)
    for c in candidates:
        if c.person_id not in conflicted:
            owners[c.person_id].add(c.researcher_id)
    return {pid: frozenset(rids) for pid, rids in owners.items()}
