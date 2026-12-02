import asyncio

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from intelligence.api import create_intelligence_router
from intelligence.governance import ClaimKind, output_problems
from intelligence.retrieval.service import SearchIndexCache, search_output
from intelligence.retrieval import LexicalRetriever, Bm25Index, SearchQuery, publication_documents

PUBLICATIONS = [
    {"halId_s": "hal-1", "title_s": ["Interférométrie SAR pour la subsidence"], "keyword_s": ["SAR"], "uri_s": "https://hal.science/hal-1"},
    {"halId_s": "hal-2", "title_s": ["Peer to peer replication"], "keyword_s": ["replication"], "uri_s": "https://hal.science/hal-2"},
]


class FakeCursor:
    def __init__(self, docs):
        self._docs = docs

    async def to_list(self, length):
        return list(self._docs)


class FakeCollection:
    def __init__(self, docs):
        self.docs, self.finds = docs, 0

    def find(self, *_args):
        self.finds += 1
        return FakeCursor(self.docs)


class FakeDb:
    def __init__(self, docs):
        self.publications = FakeCollection(docs)


def make_client(db, monkeypatch):
    cache = SearchIndexCache()
    monkeypatch.setattr("intelligence.api.search_index_cache", cache)
    app = FastAPI()
    app.include_router(create_intelligence_router(lambda: db))
    return TestClient(app), cache


def hits_for(text):
    index = Bm25Index(publication_documents(PUBLICATIONS))
    return asyncio.run(LexicalRetriever(index).search(SearchQuery(text)))


def test_hits_become_valid_derived_metric_claims_with_evidence():
    output = search_output(hits_for("peer replication"))
    assert output_problems(output) == []
    claim = output.claims[0]
    assert claim.kind is ClaimKind.DERIVED_METRIC and "BM25" in claim.formula
    assert claim.evidence[0].url == "https://hal.science/hal-2" and "Peer to peer" in claim.text


def test_no_hits_return_insufficient_evidence_not_an_empty_answer():
    output = search_output(hits_for("quantum chromodynamics"))
    assert not output.claims and output.insufficient_evidence.searched
    assert output_problems(output) == []


def test_search_endpoint_returns_contract_fields(monkeypatch):
    client, _ = make_client(FakeDb(PUBLICATIONS), monkeypatch)
    body = client.get("/api/intelligence/search", params={"q": "interferometrie", "limit": 3}).json()
    assert body["method"] == "bm25-baseline" and body["corpus_size"] == 2
    claim = body["output"]["claims"][0]
    assert claim["kind"] == "derived_metric" and claim["evidence"][0]["entity_id"] == "hal-1"
    assert claim["provenance"]["sources"] == ["HAL"]


def test_search_endpoint_abstains_and_validates_input(monkeypatch):
    client, _ = make_client(FakeDb(PUBLICATIONS), monkeypatch)
    body = client.get("/api/intelligence/search", params={"q": "quantum chromodynamics"}).json()
    assert body["output"]["claims"] == [] and body["output"]["insufficient_evidence"]["reason"]
    assert client.get("/api/intelligence/search", params={"q": "x"}).status_code == 422
    assert client.get("/api/intelligence/search", params={"q": "sar", "limit": 500}).status_code == 422
    assert client.get("/api/intelligence/search", params={"q": "a" * 301}).status_code == 422


def test_index_is_built_once_and_rebuilt_after_invalidate(monkeypatch):
    db = FakeDb(PUBLICATIONS)
    client, cache = make_client(db, monkeypatch)
    for _ in range(3):
        client.get("/api/intelligence/search", params={"q": "sar"})
    assert db.publications.finds == 1
    cache.invalidate()
    client.get("/api/intelligence/search", params={"q": "sar"})
    assert db.publications.finds == 2
