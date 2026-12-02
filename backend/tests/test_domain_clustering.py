import asyncio

import pytest

from services.domain_clustering import canon, perform_clustering

ONTOLOGY = ["ontology", "terminology", "knowledge graph"]
REMOTE = ["remote sensing", "satellite imagery", "time series"]
NAMES = {f"r{i}": f"Person{i} FAMILY{i}" for i in range(1, 9)}


class Cursor:
    def __init__(self, docs):
        self.docs = docs

    async def to_list(self, _length):
        return [dict(d) for d in self.docs]


class Collection:
    def __init__(self, docs):
        self.docs = docs

    def find(self, *_args):
        return Cursor(self.docs)


class FakeDb:
    def __init__(self, researchers, publications, doctorants=(), projects=()):
        self.researchers = Collection(researchers)
        self.publications = Collection(publications)
        self.doctorants = Collection(list(doctorants))
        self.projects = Collection(list(projects))


def pub(hal_id, title, year, authors, keywords):
    return {"halId_s": hal_id, "title_s": [title], "producedDateY_i": year, "listic_author_ids": authors,
            "keyword_s": keywords, "uri_s": f"https://hal.science/{hal_id}"}


def corpus():
    researchers = [{"_unique_id": rid, "name": n, "category": "enseignants_chercheurs"} for rid, n in NAMES.items()]
    publications = []
    for i, rid in enumerate(NAMES, start=1):
        topic = ONTOLOGY if i <= 4 else REMOTE
        publications.append(pub(f"hal-{i}a", f"Paper {i} first", 2019, [rid], topic[:2] if i % 2 else topic[1:]))
        publications.append(pub(f"hal-{i}b", f"Paper {i} second", 2023, [rid], topic))
    publications.append(pub("hal-joint", "Joint paper A", 2021, ["r1", "r2"], ONTOLOGY))
    publications.append(pub("hal-cross", "Cross domain paper", 2022, ["r4", "r5"], []))
    publications.append(pub("hal-dup", "Cross Domain Paper", 2022, ["r4", "r5"], []))  # duplicate record
    doctorants = [{"_unique_id": "d1", "name": "Student ONE", "director": NAMES["r1"], "status": "active"}]
    projects = [{"_unique_id": "p1", "NOM": "SHARED", "type": "Nationaux", "PÉRIODE": "2020-2023",
                 "members": [NAMES["r1"], NAMES["r5"], "Somebody External"]}, {"_unique_id": "p2", "NOM": "EMPTY", "members": []}]
    return FakeDb(researchers, publications, doctorants, projects)


def run(**kwargs):
    return asyncio.run(perform_clustering(corpus(), 0.34, **kwargs))


def domain_of(result, rid):
    return next(c["cluster_id"] for c in result["clusters"] for m in c["members"] if m["id"] == rid)


@pytest.fixture(scope="module")
def result():
    return run()


def test_two_topics_form_two_domains(result):
    assert result["total_clusters"] == 2
    assert {domain_of(result, f"r{i}") for i in range(1, 5)} == {domain_of(result, "r1")}
    assert {domain_of(result, f"r{i}") for i in range(5, 9)} == {domain_of(result, "r5")}
    assert domain_of(result, "r1") != domain_of(result, "r5")


def test_domain_output_counts_distinct_publications_and_years(result):
    cluster = result["clusters"][domain_of(result, "r1")]
    # 8 own papers (r1-r4) + the joint one + the cross-domain one counted once despite its duplicate record
    assert cluster["pub_count"] == 8 + 1 + 1
    assert cluster["by_year"]["2019"] == 4 and cluster["by_year"]["2023"] == 4
    assert cluster["recent_publications"][0]["year"] == 2023
    assert cluster["recent_publications"][0]["url"].startswith("https://hal.science/")


def test_copublications_are_counted_per_pair_and_per_domain_pair(result):
    pairs = {(c["a"], c["b"]): c for c in result["collaborations"]}
    assert pairs[("r1", "r2")]["count"] == 1 and pairs[("r1", "r2")]["last_year"] == 2021
    assert pairs[("r4", "r5")]["count"] == 1  # duplicate record not double counted
    a, b = sorted((domain_of(result, "r1"), domain_of(result, "r5")))
    bridge = next(x for x in result["bridges"] if (x["cluster_a_id"], x["cluster_b_id"]) == (a, b))
    assert bridge["copublications"] == 1


def test_suggestions_need_shared_keywords_and_no_copublication(result):
    members = {m["id"]: m for c in result["clusters"] for m in c["members"]}
    pairs = {(c["a"], c["b"]) for c in result["collaborations"]}
    suggested = [(m["id"], s) for m in members.values() for s in m["suggestions"]]
    assert suggested
    for rid, s in suggested:
        assert s["shared_keywords"] and s["similarity"] >= 35
        assert (rid, s["id"]) not in pairs and (s["id"], rid) not in pairs
        assert s["id"] != rid
    assert all(len(m["suggestions"]) <= 3 for m in members.values())


def test_projects_list_the_domains_they_span(result):
    assert [p["name"] for p in result["projects"]] == ["SHARED"]
    shared = result["projects"][0]
    assert set(shared["member_ids"]) == {"r1", "r5"} and shared["other_members"] == 1
    assert shared["cluster_ids"] == sorted({domain_of(result, "r1"), domain_of(result, "r5")})
    assert shared["period"] == "2020-2023"


def test_student_follows_supervisor_domain(result):
    cluster = result["clusters"][domain_of(result, "r1")]
    assert [s["id"] for s in cluster["students"]] == ["d1"]


def test_meta_discloses_method_sources_and_limits(result):
    meta = result["meta"]
    assert meta["kind"] == "derived_metric" and meta["formula"] and meta["sources"] and meta["caveats"]
    assert meta["publications_in_scope"] == 19 and meta["publications_with_keywords"] == 17
    assert meta["year_bounds"] == [2019, 2023] and meta["year_range"] == [None, None]


def test_year_filter_limits_publications_used():
    only_recent = run(start_year=2023)
    assert only_recent["meta"]["year_range"] == [2023, None]
    assert only_recent["meta"]["publications_in_scope"] == 8
    assert only_recent["meta"]["year_bounds"] == [2019, 2023]  # bounds stay those of the whole corpus
    assert all("2019" not in c["by_year"] for c in only_recent["clusters"])
    assert run(start_year=2030)["total_clusters"] == 0


def test_elisions_do_not_create_noise_keywords():
    assert canon("Travail d\u2019\u00e9quipe") == "travail equipe"
    assert canon("l'ontologie") == "ontology"
    assert canon("d'") is None
    assert canon("\u00c9quipe") is None
