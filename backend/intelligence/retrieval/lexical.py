from __future__ import annotations

import math
from collections import Counter, defaultdict
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Iterable, Mapping, Optional, Sequence

from ..governance import Evidence
from ..entity_resolution.names import normalize_text
from .base import Retriever, SearchHit, SearchQuery

# Field weights are a baseline guess, not tuned: tune only against a labelled set.
FIELD_WEIGHTS = {"title": 3, "keywords": 2, "abstract": 1, "authors": 1}
K1, B = 1.5, 0.75

STOPWORDS = frozenset(
    "le la les un une des de du et en au aux pour par sur dans avec sans est sont ce ces cette ou que qui ne pas plus "
    "the an of and or in on for to with by is are at from as be this that its it".split()
)


def tokenize(text: Optional[str]) -> list[str]:
    return [t for t in normalize_text(text).split() if len(t) > 1 and t not in STOPWORDS]


@dataclass(frozen=True)
class IndexedDocument:
    entity_type: str
    entity_id: str
    fields: Mapping[str, str]
    source: str
    url: Optional[str] = None
    passage: Optional[str] = None
    retrieved_at: Optional[datetime] = None


class Bm25Index:
    def __init__(self, documents: Iterable[IndexedDocument]) -> None:
        self.documents = list(documents)
        self._postings: dict[str, list[tuple[int, float]]] = defaultdict(list)
        self._lengths: list[float] = []
        for position, doc in enumerate(self.documents):
            tf: Counter = Counter()
            for name, text in doc.fields.items():
                for token in tokenize(text):
                    tf[token] += FIELD_WEIGHTS.get(name, 1)
            self._lengths.append(sum(tf.values()))
            for token, count in tf.items():
                self._postings[token].append((position, count))
        self._avg_length = (sum(self._lengths) / len(self._lengths)) if self._lengths else 0.0

    def __len__(self) -> int:
        return len(self.documents)

    def rank(self, text: str, limit: int, min_term_coverage: float = 0.0) -> list[tuple[int, float, tuple[str, ...]]]:
        """(document position, score, matched query terms) for documents matching at least one term.

        `min_term_coverage` drops documents that match fewer than that share of the distinct query terms.
        """
        n = len(self.documents)
        scores: dict[int, float] = defaultdict(float)
        matched: dict[int, list[str]] = defaultdict(list)
        query_terms = list(dict.fromkeys(tokenize(text)))
        for term in query_terms:
            postings = self._postings.get(term)
            if not postings:
                continue
            idf = math.log(1 + (n - len(postings) + 0.5) / (len(postings) + 0.5))
            for position, tf in postings:
                norm = K1 * (1 - B + B * self._lengths[position] / self._avg_length)
                scores[position] += idf * tf * (K1 + 1) / (tf + norm)
                matched[position].append(term)
        ordered = sorted(scores.items(), key=lambda item: (-item[1], self.documents[item[0]].entity_id))
        ordered = [item for item in ordered if len(matched[item[0]]) >= min_term_coverage * len(query_terms)]
        return [(pos, score, tuple(matched[pos])) for pos, score in ordered[:limit]]


class LexicalRetriever(Retriever):
    """BM25 baseline. Every semantic retriever must beat it on the labelled set before adoption."""

    def __init__(self, index: Bm25Index, min_term_coverage: float = 0.0) -> None:
        """Coverage 0 keeps every match; raise it only after measuring correct_abstention_rate and recall."""
        if not 0.0 <= min_term_coverage <= 1.0:
            raise ValueError("min_term_coverage must be within [0, 1]")
        self._index = index
        self._min_term_coverage = min_term_coverage

    async def search(self, query: SearchQuery) -> Sequence[SearchHit]:
        if query.filters:
            raise ValueError("the lexical retriever does not support filters")
        hits = []
        for position, score, terms in self._index.rank(query.text, query.limit, self._min_term_coverage):
            doc = self._index.documents[position]
            evidence = Evidence(
                entity_type=doc.entity_type,
                entity_id=doc.entity_id,
                source=doc.source,
                url=doc.url,
                passage=doc.passage,
                retrieved_at=doc.retrieved_at,
            )
            hits.append(SearchHit(doc.entity_type, doc.entity_id, score, (evidence,), terms))
        return hits


def _as_list(value) -> list[str]:
    if value is None:
        return []
    return [value] if isinstance(value, str) else [v for v in value if isinstance(v, str)]


def publication_documents(publications: Iterable[Mapping]) -> list[IndexedDocument]:
    documents = []
    for pub in publications:
        hal_id = pub.get("halId_s")
        titles = _as_list(pub.get("title_s"))
        if not hal_id or not titles:
            continue
        synced = pub.get("last_synced")
        documents.append(
            IndexedDocument(
                entity_type="publication",
                entity_id=hal_id,
                fields={
                    "title": titles[0],
                    "keywords": " ".join(_as_list(pub.get("keyword_s"))),
                    "abstract": " ".join(_as_list(pub.get("abstract_s"))),
                    "authors": " ".join(_as_list(pub.get("authFullName_s"))),
                },
                source="HAL",
                url=pub.get("uri_s"),
                passage=titles[0],
                retrieved_at=datetime.fromtimestamp(synced, tz=timezone.utc) if isinstance(synced, (int, float)) else None,
            )
        )
    return documents
