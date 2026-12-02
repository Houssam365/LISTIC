# LISTIC Dashboard — Database Audit

Database `listic_db` (name hardcoded in `backend/main.py`). Figures below come from a **read-only query of the live local MongoDB** during the audit and from the source JSON files. They describe a snapshot taken before Phase 0 changes (indexes and enriched publication fields are recorded in `limitations.md` section 0).

## 1. Collections

| Collection | Documents | Written by | Indexes |
|---|---|---|---|
| `researchers` | 65 | `seed_data()` once, when empty | `_id_` only |
| `projects` | 32 | `seed_data()` once, when empty | `_id_` only |
| `doctorants` | 29 | `seed_data()` once, when empty (`_id` stripped before insert) | `_id_` only |
| `publications` | 2444 | HAL sync (upsert by `halId_s`) | `_id_` only |

There is no collection for sync jobs, raw source snapshots, review decisions, documents, embeddings, partners, funding or audit logs.

## 2. Schemas observed

### `researchers`
Keys: `name`, `email`, `phone`, `office`, `address`, `url_listic`, `_unique_id` (32-hex hash, all 65 conform; **not** md5 of the name, derivation not verified), `category`, `last_updated`.

| category value | count |
|---|---|
| `enseignants_chercheurs` | 35 |
| `chercheurs_associes` | 6 |
| `émérite` (accented, singular) | 5 |
| `collaborateurs_benevoles` | 5 |
| `doctorants` | 11 |
| `administratif_et_technique` | 3 |

Not present in the database: `hal_data`, `dblp_data`, `keywords`, ORCID, idHal, research themes, team/axis. Those exist only in the per-category JSON files that the backend does **not** load (`listic_personnes.enseignants_chercheurs.json` is about 2.9 MB and contains `hal_data`, `dblp_data`, `phd_students_*`). One person, `Richard DAPOIGNY`, exists **twice** with different `_unique_id` values (categories `émérite` and `collaborateurs_benevoles`): a concrete example of the identity-resolution problem.

### `doctorants`
Fields (from source JSON): `name`, `_unique_id`, `status`, `director`, `director_affiliation`, `co_director`, `co_directors[{name}]`, `co_advisor`, `start_date`, `defense_date`, `doctoral_school`, `Sujet`, `Theme`, `NNT`, `funding`, and for some `hal_data` / `dblp_data`.

- `status`: 27 active, 1 defended, 1 missing.
- `director_affiliation`: LISTIC 26, `IsTerre` 1, `ISTerre` 1 (spelling variants), missing 1.
- `hal_data` present on 8, `funding` on 1.
- The 11 researchers with category `doctorants` all exist in `doctorants` (same `_unique_id`); 18 doctorants exist only in `doctorants`. The two collections are overlapping partial views of the same population.
- Supervisors are stored as **name strings**, not ids.

### `projects`
Fields: `NOM`, `MOTS CLÉS` (single comma-separated string, 32/32), `PARTENAIRES` (absent for Incubation), `FINANCEURS`, `PÉRIODE` (string; 27/32 match `YYYY-YYYY`, 5 do not), `_unique_id`, `members` (list of names), `type` (added at seed).

| type | count |
|---|---|
| Nationaux | 21 |
| Internationaux | 5 |
| Incubation | 5 |
| Regionaux | 1 |

- 16 of 32 projects have an **empty** `members` list. Of 30 member strings (13 distinct), 1 does not match any researcher name (`Christophe Lin-Kwong-Chon`).
- No stored link from project to publications, partners, funders or topics (partners and funders are free text).

### `publications`
Fields: `halId_s`, `title_s` (list), `producedDateY_i`, `docType_s`, `authFullName_s` (list), `journalTitle_s`, `keyword_s`, `last_synced`, `listic_author_ids` (list of researcher `_unique_id`), `listic_author_links` (per id, the methods that produced it; added after the audit).

| docType | count | docType | count |
|---|---|---|---|
| COMM | 1280 | THESE | 32 |
| ART | 654 | UNDEFINED | 22 |
| COUV | 181 | PROCEEDINGS | 13 |
| OTHER | 79 | HDR | 6 |
| REPORT | 61 | ISSUE | 5 |
| OUV | 55 | PATENT | 2 |
| POSTER | 49 | MEM | 2 |
| | | NOTICE / SOFTWARE / LECTURE | 1 each |

Coverage and quality:

| Property | Value |
|---|---|
| `keyword_s` present | 988 / 2444 (40%); 498 / 1137 (44%) for 2015 and later |
| `journalTitle_s` present | 672 / 2444 |
| Abstract, DOI, idHal, ORCID, affiliations, URL, language, funders | **not stored** (not requested from HAL) |
| `listic_author_ids` empty | 151 publications |
| Year range | 1917 to 2027; 30 records before 1990; 1 record after 2026 |
| Duplicate normalised titles | 92 titles carry 107 extra records (distinct `halId_s`) |
| Researchers (enseignants-chercheurs) with 0 publications | 2 of 35; per researcher min 0, median 39, max 253 |

## 3. Identifiers and relationships

| Relationship | How it is stored today | Reliability |
|---|---|---|
| Publication -> Researcher | `listic_author_ids` on publication, set from a lowercase substring match of researcher name inside HAL author strings | Heuristic; no idHal/ORCID; initials, name order and hyphens break it; 151 unattributed |
| Project -> Researcher | `members` name strings | Matched at request time by `names_match`; 16/32 empty |
| Doctorant -> Researcher (supervisors) | name strings in `director`, `co_director`, `co_directors`, `co_advisor` | Matched at request time; all 26 LISTIC directors resolve to a researcher today |
| Project -> Publication | **not stored**; live HAL text search at request time | Not reproducible |
| Doctorant -> Publication | only embedded `hal_data` for 8 doctorants | Sparse |
| Project -> Partner / Funder | free text | Not resolvable to entities |

Identifier scheme: `_unique_id` is an opaque 32-hex string. For 18 of 29 doctorants it equals `md5(name)` (consistent with `make_uid` in `enrich_doctorants_complet.py`); for researchers and projects it is **not** `md5(name)` or `md5(lower(name))` (0 matches), so its derivation is unverified and ids cannot be regenerated from names. Detail routes also accept `name` / `NOM` as an id.

## 4. Source JSON files (`listic-database/`)

| File | Loaded by code | Content |
|---|---|---|
| `listic personnes/listic_personnes.complete_structure.json` | yes (researchers) | one document with `data` by category and `statistics` |
| `listic personnes/listic_personnes.doctorants.json` | yes (doctorants) | 29 entries; some with `_id: {"$oid": ...}` (stripped at seed) |
| `listic_projet/listic_projets.complete_structure.json` | yes (projects) | 32 projects |
| per-category person files (`enseignants_chercheurs`, `emerites`, `chercheurs_associes`, `collaborateurs_benevoles`, `administratifs_techniques`) | **no** | richer (`hal_data`, `dblp_data`, `phd_students_*`) |
| `listic_projet/` per-type files | **no** | subsets of the complete file |
| `Anciens_membres.json` | **no** | former member names by "Année YYYY" |
| `Partners.json` | **no** | `CONTRACTS` (11) and `THEMES` (10) with Name, Funders, Period |
| `datasets.json` | **no** | 14 datasets: Title, URL, Authors |
| `enrich_data.py`, `enrich_doctorants_complet.py` | n/a | hand-curated enrichment scripts with hardcoded dictionaries (theses.fr and website sourced) |

## 5. Operational facts

- Seeding is idempotent only in the sense of "skip if non-empty": a changed JSON file is never re-imported. Re-seeding requires dropping the collection.
- `listic-database/Dockerfile` is `FROM mongo:latest` and copies the data files only for reference; compose mounts the folder into the backend container for seeding.
- Compose maps Mongo to host port `27018`; the native local run uses `27017`.
- No schema validation (`$jsonSchema`), no unique constraint on `halId_s` or `_unique_id`.

## 6. Proposed index set (applied at startup since Phase 0; see `INDEXES` in `main.py`)

| Collection | Index | Reason |
|---|---|---|
| `publications` | unique `halId_s` | upsert key, duplicate guard |
| `publications` | multikey `listic_author_ids` | every researcher-level query and the N+1 counts |
| `publications` | `producedDateY_i` | year filters and aggregations |
| `researchers` | unique `_unique_id`; `category` | lookups and filters |
| `projects`, `doctorants` | unique `_unique_id` | lookups |

## 7. Gaps to close before AI features

1. Persist abstracts, DOI, idHal, language, affiliations and URLs for publications. **Done for HAL records** (fields `abstract_s`, `doiId_s`, `authIdHal_s`, `structName_s`, `uri_s`, `language_s`; the DOI field is `doiId_s`, not `doi_s` as first assumed). Coverage after the first sync: abstract 58%, DOI 35%, idHal 93%, ORCID 0%.
2. Introduce stable entity ids that do not depend on name strings, with an alias table.
3. Persist ADUM/theses.fr results and sync run state.
4. Load or retire the unused JSON sources (`Partners.json`, `datasets.json`, `Anciens_membres.json`, per-category person files) deliberately.
5. Add a provenance record per ingested field (source, retrieval time, original id/URL, transformation version).
