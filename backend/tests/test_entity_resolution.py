from intelligence.entity_resolution import (
    PersonRecord,
    Researcher,
    ResearcherIndex,
    alias_conflicts,
    build_alias_map,
    derive_alias_candidates,
    find_duplicate_people,
    find_duplicate_publications,
    name_tokens,
    normalize_title,
    parse_author_entries,
    propose_links,
)
from intelligence.entity_resolution.matching import MatchReason
from intelligence.entity_resolution.report import build_report
from intelligence.governance import ConfidenceBand

SEP = "_FacetSep_"


def index_of(*names):
    return ResearcherIndex(Researcher(f"r{i}", n) for i, n in enumerate(names))


def link_for(author, index, alias_map=None):
    return propose_links(parse_author_entries({"authFullName_s": [author]}), index, alias_map)


# ---- names ----

def test_tokens_ignore_accent_case_order_and_hyphen():
    assert name_tokens("Éric BENOIT") == name_tokens("Benoit Eric") == name_tokens("eric-benoit")
    assert name_tokens("Lamia-Amel BERRAH") == name_tokens("Berrah Lamia Amel")


def test_tokens_empty_and_none():
    assert name_tokens(None) == frozenset()
    assert name_tokens("  ,; ") == frozenset()


def test_normalize_title_accepts_list_and_strips_punctuation():
    assert normalize_title(["Un Titre: Éprouvé !"]) == "un titre eprouve"
    assert normalize_title([]) == ""


# ---- matching ----

def test_exact_match_is_accent_and_order_insensitive():
    idx = index_of("Éric BENOIT", "Alexandre BENOIT")
    (link,) = link_for("Eric Benoit", idx)
    assert link.researcher_id == "r0" and link.reason is MatchReason.EXACT_NAME and link.band is ConfidenceBand.HIGH
    (link,) = link_for("Benoit, Alexandre", idx)
    assert link.researcher_id == "r1"


def test_homonym_surname_alone_does_not_match():
    assert link_for("Benoit", index_of("Éric BENOIT", "Alexandre BENOIT")) == []


def test_initial_variant_is_low_and_picks_matching_initial_only():
    idx = index_of("Éric BENOIT", "Alexandre BENOIT")
    (link,) = link_for("A. Benoit", idx)
    assert link.researcher_id == "r1" and link.reason is MatchReason.INITIAL_VARIANT
    assert link.band is ConfidenceBand.LOW and not link.ambiguous


def test_initial_variant_ambiguous_when_two_researchers_fit():
    idx = index_of("Alice BENOIT", "Albert BENOIT")
    links = link_for("A. Benoit", idx)
    assert len(links) == 2 and all(l.ambiguous and l.band is ConfidenceBand.LOW for l in links)


def test_partial_name_extra_middle_name_is_low():
    (link,) = link_for("Lamia Berrah", index_of("Lamia-Amel BERRAH"))
    assert link.reason is MatchReason.PARTIAL_NAME and link.band is ConfidenceBand.LOW


def test_different_first_name_same_surname_no_match():
    assert link_for("Paul Benoit", index_of("Éric BENOIT")) == []


def test_duplicate_researcher_records_are_ambiguous_medium():
    idx = index_of("Richard DAPOIGNY", "Richard DAPOIGNY")
    links = link_for("Dapoigny Richard", idx)
    assert {l.researcher_id for l in links} == {"r0", "r1"}
    assert all(l.ambiguous and l.band is ConfidenceBand.MEDIUM for l in links)


def test_substring_false_positive_of_legacy_matcher_is_not_proposed():
    # legacy: "li chen".lower() in "wei li chen zhang".lower() -> True. Token matching must not equal that.
    idx = index_of("Li CHEN")
    assert link_for("Wei Li Chen Zhang", idx)[0].band is ConfidenceBand.LOW  # partial only, never HIGH


def test_parse_entries_reads_paired_field_and_falls_back():
    doc = {
        "authFullNamePersonIDIDHal_fs": [
            f"Barlatier Patrick{SEP}872972{SEP}",
            f"Richard Dapoigny{SEP}1436645{SEP}richard-dapoigny",
        ],
        "authFullName_s": ["Barlatier Patrick", "Richard Dapoigny", "Extra Author"],
    }
    entries = parse_author_entries(doc)
    assert [e.name for e in entries] == ["Barlatier Patrick", "Richard Dapoigny", "Extra Author"]
    assert entries[0].person_id == "872972" and entries[0].id_hal is None
    assert entries[1].id_hal == "richard-dapoigny" and entries[2].person_id is None
    assert parse_author_entries({}) == []


def test_hal_person_id_zero_is_a_placeholder_not_an_identity():
    doc = {"authFullNamePersonIDIDHal_fs": [f"Some Author{SEP}0{SEP}"]}
    assert parse_author_entries(doc)[0].person_id is None
    idx = index_of("Some AUTHOR", "Other PERSON")
    docs = [doc_with(f"h{i}", ("Some Author", "0", ""), ("Other Person", "0", "")) for i in range(3)]
    assert derive_alias_candidates(docs, idx) == []


# ---- aliases ----

def doc_with(hal_id, *authors):
    return {
        "halId_s": hal_id,
        "authFullNamePersonIDIDHal_fs": [f"{n}{SEP}{pid}{SEP}{idhal}" for n, pid, idhal in authors],
    }


def test_alias_candidates_need_support_and_enable_variant_linking():
    idx = index_of("Richard DAPOIGNY")
    docs = [
        doc_with("h1", ("Richard Dapoigny", "1436645", "richard-dapoigny")),
        doc_with("h2", ("Dapoigny Richard", "1436645", "richard-dapoigny")),
        doc_with("h3", ("Other Person", "5", "")),
    ]
    candidates = derive_alias_candidates(docs, idx, min_support=2)
    assert [(c.researcher_id, c.person_id, c.id_hal, c.support) for c in candidates] == [
        ("r0", "1436645", "richard-dapoigny", 2)
    ]
    assert derive_alias_candidates(docs, idx, min_support=3) == []

    alias_map = build_alias_map(candidates)
    entries = parse_author_entries(doc_with("h4", ("R. D.", "1436645", "")))
    (link,) = propose_links(entries, idx, alias_map)
    assert link.reason is MatchReason.HAL_PERSON_ID and link.band is ConfidenceBand.MEDIUM


def test_conflicting_person_id_is_reported_and_not_used():
    idx = index_of("Richard DAPOIGNY", "Richard DAPOIGNY")
    docs = [doc_with(f"h{i}", ("Richard Dapoigny", "1436645", "")) for i in range(2)]
    candidates = derive_alias_candidates(docs, idx)
    assert alias_conflicts(candidates) == {"1436645": frozenset({"r0", "r1"})}
    assert build_alias_map(candidates) == {}


# ---- duplicates ----

def test_duplicate_people_within_and_across_collections():
    records = [
        PersonRecord("researchers", "a", "Richard DAPOIGNY", "émérite"),
        PersonRecord("researchers", "b", "Dapoigny Richard", "collaborateurs_benevoles"),
        PersonRecord("researchers", "c", "Eric BENOIT", "doctorants"),
        PersonRecord("doctorants", "d", "Éric Benoit"),
        PersonRecord("researchers", "e", "Alexandre BENOIT"),
    ]
    groups = {g.key: g for g in find_duplicate_people(records)}
    assert set(groups) == {"dapoigny richard", "benoit eric"}
    assert groups["dapoigny richard"].scope == "within_collection"
    assert groups["benoit eric"].scope == "across_collections"


def pub(hal_id, title, year, doi=None, authors=("A One", "B Two"), doc_type="ART"):
    doc = {"halId_s": hal_id, "title_s": [title], "producedDateY_i": year, "docType_s": doc_type, "authFullName_s": list(authors)}
    if doi:
        doc["doiId_s"] = doi
    return doc


TITLE = "A long enough title about knowledge graphs"


def test_same_doi_is_high_and_case_insensitive():
    (c,) = find_duplicate_publications([pub("h1", TITLE, 2020, "10.1/X"), pub("h2", TITLE.upper(), 2021, "10.1/x")])
    assert c.band is ConfidenceBand.HIGH and "same_doi" in c.reasons


def test_same_year_and_authors_without_doi_is_high():
    (c,) = find_duplicate_publications([pub("h1", TITLE, 2020), pub("h2", TITLE, 2020, doc_type="COMM")])
    assert c.band is ConfidenceBand.HIGH and "different_doc_type" in c.reasons and "author_overlap" in c.reasons


def test_different_dois_downgrade_to_low():
    (c,) = find_duplicate_publications([pub("h1", TITLE, 2020, "10.1/a"), pub("h2", TITLE, 2020, "10.1/b")])
    assert c.band is ConfidenceBand.LOW and "different_doi" in c.reasons


def test_year_gap_is_low_and_short_titles_are_ignored():
    (c,) = find_duplicate_publications([pub("h1", TITLE, 2015), pub("h2", TITLE, 2020)])
    assert c.band is ConfidenceBand.LOW and "year_gap" in c.reasons
    assert find_duplicate_publications([pub("h1", "Editorial", 2020), pub("h2", "Editorial", 2020)]) == []


def test_same_hal_id_is_not_a_duplicate():
    assert find_duplicate_publications([pub("h1", TITLE, 2020), pub("h1", TITLE, 2020)]) == []


# ---- report ----

def test_report_is_pure_and_quantifies_legacy_differences():
    researchers = [
        {"_unique_id": "u1", "name": "Éric BENOIT", "category": "enseignants_chercheurs"},
        {"_unique_id": "u2", "name": "Li CHEN", "category": "enseignants_chercheurs"},
    ]
    pubs = [
        {**pub("h1", TITLE, 2020, authors=("Eric Benoit",)), "listic_author_ids": []},  # missed by legacy
        {**pub("h2", TITLE + " two", 2020, authors=("Eric Benoit",)), "listic_author_ids": ["u1"]},  # agreed
        {**pub("h3", TITLE + " three", 2020, authors=("Zed Zeta",)), "listic_author_ids": ["u2"]},  # legacy only
    ]
    report = build_report(researchers, [], pubs)
    att = report["attribution"]
    assert att["agreed"] == 1 and att["legacy_only"] == 1
    assert att["proposed_only_by_band"] == {"high": 1}
    assert att["publications_unattributed_legacy"] == 1
    assert att["unattributed_recoverable_high_or_medium"] == 1
    assert report["inputs"] == {"researchers": 2, "doctorants": 0, "publications": 3}
