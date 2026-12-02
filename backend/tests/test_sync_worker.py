import asyncio
import json

import httpx
import pytest

from services import sync_worker
from services.sync_worker import (
    SyncResult,
    attribute_authors,
    build_hal_params,
    fetch_hal_docs,
    match_listic_author_ids,
    prepare_upsert,
)

RESEARCHERS = [
    {"_unique_id": "r1", "name": "Richard Dapoigny"},
    {"_unique_id": "r2", "name": "Sylvie Galichet"},
]


def test_params_request_enrichment_fields_and_stable_paging():
    params = build_hal_params(["A B", "C D"], start=500)
    assert params["q"] == 'authFullName_t:("A B" OR "C D")'
    assert params["start"] == 500 and params["rows"] == sync_worker.PAGE_SIZE
    assert params["sort"] == "docid asc"
    for field in ("abstract_s", "doiId_s", "authIdHal_s", "authFullNamePersonIDIDHal_fs", "language_s", "uri_s", "structName_s"):
        assert field in params["fl"].split(",")


def test_author_matching_keeps_substring_semantics_and_accepts_string():
    assert match_listic_author_ids(["Barlatier Patrick", "RICHARD DAPOIGNY"], RESEARCHERS) == ["r1"]
    assert match_listic_author_ids("Sylvie Galichet", RESEARCHERS) == ["r2"]
    assert match_listic_author_ids(None, RESEARCHERS) == []


def test_prepare_upsert_sets_provenance_fields_and_skips_records_without_id():
    doc = {"halId_s": "hal-1", "authFullName_s": ["Richard Dapoigny"], "abstract_s": ["text"], "doiId_s": "10.1/x"}
    op = prepare_upsert(doc, RESEARCHERS, now=123.0)
    assert op is not None
    update = op._doc["$set"]
    assert update["abstract_s"] == ["text"] and update["doiId_s"] == "10.1/x"
    assert update["listic_author_ids"] == ["r1"] and update["last_synced"] == 123.0
    assert prepare_upsert({"title_s": ["no id"]}, RESEARCHERS, now=1.0) is None


def test_attribution_adds_only_unambiguous_exact_names_and_records_methods():
    people = [
        {"_unique_id": "r1", "name": "Richard Dapoigny"},
        {"_unique_id": "r3", "name": "Éric BENOIT"},
        {"_unique_id": "r4", "name": "Alexandre BENOIT"},
    ]
    doc = {"authFullName_s": ["Richard Dapoigny", "Eric Benoit", "A Benoit"]}
    assert attribute_authors(doc, people) == [
        {"researcher_id": "r1", "methods": ["legacy_substring", "exact_name"]},
        {"researcher_id": "r3", "methods": ["exact_name"]},
    ]  # initial-only "A Benoit" (low band) is not stored


def test_attribution_keeps_legacy_link_and_skips_duplicate_records():
    people = [
        {"_unique_id": "r1", "name": "Li CHEN"},
        {"_unique_id": "d1", "name": "Richard DAPOIGNY"},
        {"_unique_id": "d2", "name": "Richard DAPOIGNY"},
    ]
    doc = {"authFullName_s": ["Wei Li Chen Zhang", "Richard Dapoigny"]}
    links = attribute_authors(doc, people)
    assert {"researcher_id": "r1", "methods": ["legacy_substring"]} in links
    assert [l["researcher_id"] for l in links if l["researcher_id"].startswith("d")] == ["d1"]  # legacy first match only


def test_prepare_upsert_stores_links_next_to_ids():
    people = [{"_unique_id": "r3", "name": "Éric BENOIT"}]
    op = prepare_upsert({"halId_s": "hal-9", "authFullName_s": ["Eric Benoit"]}, people, now=1.0)
    update = op._doc["$set"]
    assert update["listic_author_ids"] == ["r3"]
    assert update["listic_author_links"] == [{"researcher_id": "r3", "methods": ["exact_name"]}]


def test_sync_result_status():
    assert SyncResult(batches_total=3).status == "completed"
    assert SyncResult(batches_total=3, batches_failed=1).status == "partial"
    assert SyncResult(batches_total=3, batches_failed=3).status == "error"
    assert SyncResult().status == "error"


@pytest.fixture
def no_sleep(monkeypatch):
    async def instant(_seconds):
        return None

    monkeypatch.setattr(sync_worker.asyncio, "sleep", instant)


def test_fetch_follows_pagination_until_num_found(no_sleep):
    corpus = [{"halId_s": f"hal-{i}"} for i in range(5)]
    seen_starts = []

    def handler(request: httpx.Request) -> httpx.Response:
        start = int(request.url.params["start"])
        seen_starts.append(start)
        page = corpus[start:start + 2]  # server caps pages below the requested size
        return httpx.Response(200, json={"response": {"numFound": len(corpus), "docs": page}})

    async def run():
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            return await fetch_hal_docs(client, ["A B"])

    docs = asyncio.run(run())
    assert [d["halId_s"] for d in docs] == [d["halId_s"] for d in corpus]
    assert seen_starts == [0, 2, 4]


def test_fetch_retries_transient_errors_then_succeeds(no_sleep):
    calls = {"n": 0}

    def handler(request: httpx.Request) -> httpx.Response:
        calls["n"] += 1
        if calls["n"] < 3:
            return httpx.Response(503)
        return httpx.Response(200, json={"response": {"numFound": 1, "docs": [{"halId_s": "hal-1"}]}})

    async def run():
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            return await fetch_hal_docs(client, ["A B"])

    assert asyncio.run(run()) == [{"halId_s": "hal-1"}]
    assert calls["n"] == 3


def test_fetch_gives_up_after_max_attempts(no_sleep):
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(503)

    async def run():
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            return await fetch_hal_docs(client, ["A B"])

    with pytest.raises(httpx.HTTPStatusError):
        asyncio.run(run())


def test_fetch_does_not_retry_client_errors(no_sleep):
    calls = {"n": 0}

    def handler(request: httpx.Request) -> httpx.Response:
        calls["n"] += 1
        return httpx.Response(400, content=json.dumps({"error": "bad query"}))

    async def run():
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            return await fetch_hal_docs(client, ["A B"])

    with pytest.raises(httpx.HTTPStatusError):
        asyncio.run(run())
    assert calls["n"] == 1
