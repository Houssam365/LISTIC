# LISTIC Dashboard — Entity Audit (as implemented)

This file documents the entities and relationships that **exist today**. The target canonical model is proposed separately in `.github/knowledge/domain-model.md`.

## 1. Entity-relationship view (current)

```mermaid
erDiagram
    RESEARCHER ||--o{ PUBLICATION : "listic_author_ids (substring name match at sync)"
    RESEARCHER ||--o{ DOCTORANT : "director / co_director(s) / co_advisor (name strings)"
    PROJECT }o--o{ RESEARCHER : "members (name strings)"
    DOCTORANT }o..o| RESEARCHER : "same person when category=doctorants (same _unique_id, 11 cases)"
    PROJECT }o..o{ PUBLICATION : "NOT STORED - live HAL text search by NOM"
    PROJECT }o..o{ PARTNER : "free text PARTENAIRES / FINANCEURS"
```

Solid lines are stored or computed from stored fields; dotted lines are not stored or are only partially populated.

## 2. Entities

| Entity | Store | Count | Identity | Key attributes | Notes |
|---|---|---|---|---|---|
| Researcher | `researchers` | 65 | `_unique_id` (opaque hash) | name, email, phone, office, address, url_listic, category | Category taxonomy mixes status (émérite) and role (enseignants_chercheurs). Same person can appear twice (Richard DAPOIGNY). No ORCID/idHal/themes/team. |
| Doctorant | `doctorants` (plus 11 rows in `researchers`) | 29 | `_unique_id` (18/29 = md5(name)) | status, director(s), start/defense date, doctoral_school, Sujet, Theme, NNT, funding | Supervisors are strings. Two overlapping sources. |
| Project | `projects` | 32 | `_unique_id` or `NOM` | NOM, MOTS CLÉS (string), PARTENAIRES, FINANCEURS, PÉRIODE (string), members, type | Dates are strings; no budget, no coordinator, no funding programme id. |
| Publication | `publications` | 2444 | `halId_s` | title, year, docType, authors, journal, keywords, listic_author_ids | No abstract/DOI/idHal. Duplicates by title exist. |
| Partner / Contract / Theme | `Partners.json` only | 11 contracts, 10 themes | none | Name, Funders, Period | **Not loaded anywhere.** |
| Dataset | `datasets.json` only | 14 | none | Title, URL, Authors | **Not loaded anywhere.** |
| Former member | `Anciens_membres.json` only | – | none | name by year | **Not loaded anywhere.** |

## 3. Derived (non-persisted) entities

| Derived entity | Produced by | Persisted? |
|---|---|---|
| Cluster (topic group of researchers) | `ml_clustering.perform_clustering` (TF-IDF + Ward, `n_clusters` derived from `granularity`) | no, recomputed per call; `cluster_id` is a positional label, not stable across granularity values or member sets |
| Collaboration pair / triple / co-supervision pair | `advanced_stats.compute_collaborations` | no |
| Bridge (cluster pair) | `/api/analytics/cluster-bridges` | no |
| Inconsistency issue | `/api/analytics/inconsistencies` (rules: `missing_hal_data`, `low_hal_coverage`, `missing_director`, `status_mismatch`, `unknown_director`, ADUM missing/mismatch, `project_no_members`) | no |
| ADUM thesis record | `services/adum.py` | in process memory only |
| Website member record | `services/listic_scraper.py` | no |
| Sync run | `sync_status` dict | in process memory only |
| Lab health score | `/api/analytics/health-score` | no |

## 4. How relationships are resolved today

| Relationship | Resolution rule | Failure modes |
|---|---|---|
| Publication to Researcher | At HAL sync: `researcher.name.lower() in hal_author.lower()` | Substring false positives; misses "Last, First" order, initials, hyphenation, accents; 151 unattributed publications |
| Project to Researcher | `names_match(normalize(name), normalize(member))` at request time | Substring either way; the 16 projects with empty `members` are invisible |
| Doctorant supervision | `names_match` against all supervisor strings at request time | Name variants; same person with two ids |
| Project to Publication | Live HAL free-text query using project name/acronym | Not stored, not auditable, misses acknowledgements, can return unrelated hits for short acronyms |
| Researcher to Topic | Keywords of attributed publications (`keyword_s`) plus PhD subject words (TF-IDF) | Only 40% of publications carry keywords; no abstracts |

`normalize_name` lowercases and strips accents; `names_match` returns true when one normalised string contains the other.

## 5. Gaps relative to the target platform

| Target entity | Present today? |
|---|---|
| Topic | No (only ephemeral cluster labels and keyword strings) |
| Funding / Call | No (FINANCEURS free text only) |
| Institution (ROR) | No |
| Partner as entity | JSON only, unloaded |
| Document (uploaded report/call) | No |
| Embedding / chunk | No |
| Evidence / provenance / review decision / audit log | No |
| Stable aliases per person (idHal, ORCID, name variants) | No |
