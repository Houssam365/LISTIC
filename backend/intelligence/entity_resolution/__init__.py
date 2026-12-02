"""Identity resolution: name normalisation, evidence-based author matching and duplicate candidates.

Everything here is deterministic, read-only and proposal-only: no function writes to the database or
merges records. Results carry reason codes and confidence bands so a reviewer can decide.
"""
from .duplicates import (
    DuplicateCandidate,
    DuplicatePeopleGroup,
    PersonRecord,
    find_duplicate_people,
    find_duplicate_publications,
)
from .matching import (
    AliasCandidate,
    AuthorEntry,
    AuthorLink,
    MatchReason,
    Researcher,
    ResearcherIndex,
    alias_conflicts,
    build_alias_map,
    derive_alias_candidates,
    high_confidence_links,
    parse_author_entries,
    propose_links,
)
from .names import name_tokens, normalize_text, normalize_title

__all__ = [
    "AliasCandidate",
    "AuthorEntry",
    "AuthorLink",
    "DuplicateCandidate",
    "DuplicatePeopleGroup",
    "MatchReason",
    "PersonRecord",
    "Researcher",
    "ResearcherIndex",
    "alias_conflicts",
    "build_alias_map",
    "derive_alias_candidates",
    "find_duplicate_people",
    "find_duplicate_publications",
    "high_confidence_links",
    "name_tokens",
    "normalize_text",
    "normalize_title",
    "parse_author_entries",
    "propose_links",
]
