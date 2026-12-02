import asyncio
import json

import pytest

from intelligence.evaluations.runner import evaluate_retriever, load_cases
from intelligence.retrieval import Bm25Index, LexicalRetriever, SearchQuery, publication_documents, tokenize

PUBLICATIONS = [
    {"halId_s": "hal-1", "title_s": ["Interférométrie SAR pour la subsidence urbaine"], "keyword_s": ["SAR", "subsidence"], "abstract_s": ["Mesure des déformations du sol."], "authFullName_s": ["Marie Curie"], "uri_s": "https://hal.science/hal-1", "last_synced": 1700000000.0},
    {"halId_s": "hal-2", "title_s": ["Peer to peer replication of documents"], "keyword_s": ["replication", "p2p"], "abstract_s": ["We study replication in peer networks."], "authFullName_s": ["Alan Turing"], "uri_s": "https://hal.science/hal-2"},
    {"halId_s": "hal-3", "title_s": ["Graph neural networks for remote sensing"], "keyword_s": ["graph", "remote sensing"], "abstract_s": "Classification of SAR images with graphs.", "authFullName_s": ["Ada Lovelace"]},
    {"halId_s": "hal-4", "title_s": ["Rule based expert systems"], "keyword_s": [], "abstract_s": None},
    {"halId_s": None, "title_s": ["No identifier"]},
    {"halId_s": "hal-6", "title_s": []},
]


def retriever():
    return LexicalRetriever(Bm25Index(publication_documents(PUBLICATIONS)))


def search(text, limit=10, **kwargs):
    return asyncio.run(retriever().search(SearchQuery(text, limit=limit, **kwargs)))


def test_tokenize_is_accent_and_case_insensitive_and_drops_stopwords():
    assert tokenize("Interférométrie SAR de la Subsidence") == ["interferometrie", "sar", "subsidence"]
    assert tokenize(None) == []
    assert tokenize("the of and") == []


def test_publication_documents_skip_records_without_id_or_title():
    docs = publication_documents(PUBLICATIONS)
    assert [d.entity_id for d in docs] == ["hal-1", "hal-2", "hal-3", "hal-4"]
    assert docs[0].retrieved_at is not None and docs[1].retrieved_at is None


def test_accented_corpus_matches_unaccented_query():
    hits = search("interferometrie subsidence")
    assert hits[0].entity_id == "hal-1"


def test_title_match_outranks_body_only_match():
    # "sar" is a title+keyword term in hal-1 and only an abstract/keyword term elsewhere
    ids = [h.entity_id for h in search("SAR")]
    assert ids[0] == "hal-1" and "hal-3" in ids


def test_rarer_terms_weigh_more():
    hits = search("replication sar")
    assert hits[0].entity_id == "hal-2"  # "replication" is rarer than "sar" in this corpus


def test_no_match_returns_empty_instead_of_a_guess():
    assert search("quantum chromodynamics") == []
    assert search("the of and") == []


def test_every_hit_carries_evidence_and_matched_terms():
    for hit in search("peer replication"):
        assert hit.evidence and hit.evidence[0].entity_id == hit.entity_id
        assert hit.evidence[0].source == "HAL" and hit.evidence[0].passage
        assert set(hit.matched_terms) <= {"peer", "replication"} and hit.matched_terms
    assert search("peer")[0].evidence[0].url == "https://hal.science/hal-2"


def test_limit_and_deterministic_order():
    assert len(search("sar", limit=1)) == 1
    assert [h.entity_id for h in search("sar")] == [h.entity_id for h in search("sar")]


def test_filters_are_rejected_not_ignored():
    with pytest.raises(ValueError):
        search("sar", filters={"year": "2020"})


def test_empty_index_returns_empty():
    assert asyncio.run(LexicalRetriever(Bm25Index([])).search(SearchQuery("sar"))) == []


def test_min_term_coverage_lets_the_retriever_abstain():
    index = Bm25Index(publication_documents(PUBLICATIONS))
    query = SearchQuery("quantum replication peer")
    assert [h.entity_id for h in asyncio.run(LexicalRetriever(index).search(query))] == ["hal-2"]
    assert asyncio.run(LexicalRetriever(index, 1.0).search(SearchQuery("quantum replication"))) == []
    assert [h.entity_id for h in asyncio.run(LexicalRetriever(index, 0.6).search(query))] == ["hal-2"]
    with pytest.raises(ValueError):
        LexicalRetriever(index, 1.5)


def write_cases(tmp_path, rows):
    path = tmp_path / "retrieval.v1.jsonl"
    path.write_text("\n".join(json.dumps(r) for r in rows), encoding="utf-8")
    return path


def test_load_cases_requires_named_annotator_and_unique_ids(tmp_path):
    good = {"id": "q1", "query": "sar", "relevant": {"hal-1": 2}, "annotator": "A. Member"}
    assert load_cases(write_cases(tmp_path, [good]))[0].relevant == {"hal-1": 2.0}
    with pytest.raises(ValueError):
        load_cases(write_cases(tmp_path, [{**good, "annotator": " "}]))
    with pytest.raises(ValueError):
        load_cases(write_cases(tmp_path, [{k: v for k, v in good.items() if k != "annotator"}]))
    with pytest.raises(ValueError):
        load_cases(write_cases(tmp_path, [good, good]))


def test_evaluate_reports_quality_abstention_and_latency(tmp_path):
    rows = [
        {"id": "q1", "query": "interferometrie subsidence", "relevant": {"hal-1": 2}, "annotator": "A"},
        {"id": "q2", "query": "peer replication", "relevant": {"hal-3": 1}, "annotator": "A"},
        {"id": "q3", "query": "quantum chromodynamics", "relevant": {}, "annotator": "A"},
        {"id": "q4", "query": "replication", "relevant": {}, "annotator": "A"},
    ]
    run = asyncio.run(evaluate_retriever(retriever(), load_cases(write_cases(tmp_path, rows)), "bm25", "retrieval.v1.jsonl", "v1", k=3))
    m = run.metrics
    assert m["answerable_cases"] == 2 and m["unanswerable_cases"] == 2
    assert m["recall@3"] == pytest.approx(0.5)  # q1 found, q2 missed
    assert m["correct_abstention_rate"] == pytest.approx(0.5)  # q3 abstains, q4 does not
    assert m["latency_ms_p50"] >= 0 and m["latency_ms_p95"] >= m["latency_ms_p50"]
    assert run.dataset_version == "v1"
