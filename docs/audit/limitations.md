# LISTIC Dashboard — Limitations and Risks

Every item cites evidence in the code or in the live database. Severity reflects impact on turning the dashboard into an evidence-first research-intelligence platform (not on current day-to-day use).

Legend: **C** critical, **H** high, **M** medium, **L** low.

## 0. Resolution log

The tables below are the audit snapshot taken before any change. Items resolved afterwards are listed here (verified on 2026-10-12 against the running backend and local MongoDB, plus `backend/tests/`).

| ID | Resolution | Remaining |
|---|---|---|
| B-01 | Matchmaking uses `MATCHMAKING_CANDIDATE_CATEGORIES` with `"émérite"`; a test checks the categories against the source JSON. | Emeritus matches now appear in suggestions (behaviour change). |
| B-02, B-03 | One shared run path for scheduler and manual trigger; status is `completed`, `partial` (some batches failed) or `error`, with the first errors in `errors`. A second trigger while running returns 409. | `sync_status` is still in process memory (lost on restart). |
| B-04 | HAL fetch pages with `start`/`rows=500`, stable `sort=docid asc`, until `numFound`; retries on 429/5xx/transport errors. | None for the current corpus (publication count stayed 2444). |
| B-05 | `/api/sync/status` no longer returns the ADUM `last_data` list (kept in memory). | ADUM sync reported 0 theses at the last check; not investigated. |
| S-02 | CORS allow-list from `CORS_ORIGINS` (default `http://localhost:5173`, `http://127.0.0.1:5173`), credentials off, methods GET and POST. | Set `CORS_ORIGINS` for any non-local deployment. |
| S-03 | `/api/sync/hal` and `/api/sync/adum` are `POST` (202); the two frontend callers were updated. | Still unauthenticated: S-01 stays open until the lab chooses an auth method. |
| P-01 | Indexes created at startup (`INDEXES` in `main.py`); failures are logged, not fatal. Verified present. | N+1 queries (P-02) unchanged. |
| D-01 (partial) | The HAL worker now stores `abstract_s`, `doiId_s`, `authIdHal_s`, `authOrcidIdExt_s`, `authFullNamePersonIDIDHal_fs`, `language_s`, `uri_s`, `structName_s`, `publicationDate_s`, `openAccess_bool`. After the first sync of 2444 publications: abstract 1427 (58%), DOI 867 (35%), idHal 2261 (93%), language 2444, URL 2444, affiliations 2430, ORCID 0. `authFullNamePersonIDIDHal_fs` (name, HAL person id and idHal aligned per author) is present on all 2444. | 1017 publications have no abstract in HAL; ORCID is not returned by HAL for these records; C-01 (licence and model-vendor terms) is still undocumented. |
| D-03, D-05, D-08, M-02 (measured, nothing merged) | `backend/intelligence/entity_resolution/` adds one accent-, case-, order- and hyphen-insensitive name normaliser, author matching with reason codes and bands, HAL person-id alias candidates, duplicate-person and duplicate-publication candidates, and a read-only report (`python -m intelligence.entity_resolution.report`). Live run (2444 publications, 65 researchers): all 2900 stored `listic_author_ids` links are reproduced (0 legacy-only). Proposed additions: 304 high-confidence (accent or hyphen variants such as `Eric Benoit`, `Nicolas Méger`, `Christophe Lin-Kwong-Chon`), 31 medium (second Richard DAPOIGNY record), 87 low (initial or partial names, includes false positives such as `Alexandre-Benoit Roland` against `Alexandre BENOIT`). 136 of the 151 unattributed publications get a high or medium proposal, all 151 get at least a low one. Duplicate persons: 1 within `researchers` (Richard DAPOIGNY, also sharing one HAL person id) and 11 across `researchers` and `doctorants` (same `_unique_id`). HAL person-id alias candidates: 61 for 50 researchers; HAL id `0` is a placeholder and is ignored; Éric BENOIT appears under two HAL person ids (18355 and 5923). Duplicate publication candidates: 114 groups, 128 extra records (52 high, 32 medium, 30 low; different DOIs force low). | `listic_author_ids` is not rewritten: switching the sync to the new matcher is a lab decision. Low-band links and duplicate merges need human review. Doctorants stored only in `doctorants` (18) are not in the researcher index. The 114 groups differ from the audit's 92 because titles are now normalised and records are de-duplicated by `halId_s`. |
| D-03 (attribution applied) | The sync stores `listic_author_ids` as the union of the legacy substring match and unambiguous exact-name (high band) matches, and `listic_author_links` with the methods behind each id (`legacy_substring`, `exact_name`). Verified live on 2026-10-12 against a pre-change backup: 0 legacy links lost, 304 added, links 2900 to 3204, unattributed publications 151 to 15. Rollback: drop ids whose `methods` is exactly `["exact_name"]`. | 54 links are `legacy_substring` only and unreviewed: 31 are the duplicate Richard DAPOIGNY record, 23 are probable legacy false positives from hyphenated first names (`Jean-Paul Mathieu` on `Paul MATHIEU`, 12 links; `Roch-Alexandre Benoit` on `Alexandre BENOIT`, 8, which may be the same person; `Jean-Christophe Roche`, `Julien Roche-Prellezo`). They are kept until reviewed. |
| G-01 (re-checked) | `OracleOmnibar.jsx` has no importer in `frontend/src`, so it is not mounted or visible today. | Do not mount it; deleting it is recommended (ADR 0008). |
| S-01 (interim) | `backend/auth.py` gates `POST /api/sync/hal` and `/api/sync/adum` with `Authorization: Bearer <LISTIC_ADMIN_TOKEN>`; open with a startup warning while the variable is unset. | Read routes are still open; SSO (OIDC) target in ADR 0007. Setting the token breaks the dashboard sync buttons by design. |
| Feature 1 baseline | `backend/intelligence/retrieval/lexical.py` is an in-process BM25 over 2444 publications (title x3, keywords x2, abstract, authors), accent- and case-insensitive, with a small FR/EN stopword list. Every hit carries `Evidence` (HAL id, URL, title) and its matched terms; no match returns an empty list. `backend/intelligence/evaluations/runner.py` computes recall, precision and nDCG at k, correct-abstention rate and latency p50/p95 on a labelled set, and `python -m intelligence.evaluations.lexical_baseline --query ...` runs it read-only on the local database. `GET /api/intelligence/search?q=&limit=` (`backend/intelligence/api.py`) serves it: each hit is a `derived_metric` claim (formula, HAL evidence with URL and retrieval time), an unmatched query returns `insufficient_evidence`, and the in-process index is rebuilt after each HAL sync. Verified live on 2026-10-12. Spot checks (not a benchmark): English topical queries rank the expected HAL records first (`SAR interferometry subsidence`, `peer to peer replication`). | No labelled query set exists, so no quality number is reported. Observed weaknesses to beat: no stemming or cross-language match (`reseaux de neurones` finds `Réseaux de Petri` and misses English neural-network papers); duplicate HAL records appear as adjacent identical hits (114 known groups); a nonsense three-word query returns hits on one shared word unless `--min-coverage 0.5` is set (it then abstains), a threshold to choose only on the labelled set. |
| Cluster map upgrade | `backend/services/domain_clustering.py` accepts a year range and returns per-domain publication counts and yearly series, co-publication counts between researchers and domains, projects with their domains, collaboration leads per researcher and a `meta` block (formula, sources, year bounds, caveats). The frontend adds topic, subject and project search with the reason for each match, domain and person panels, year filter, CSV, Markdown and PNG export and a "how to read" panel. | Keywords exist for about 40% of publications, so the other 60% do not shape the domains. Collaboration leads are keyword similarity, not validated; co-publication counts inherit the legacy false author links and the duplicate Richard DAPOIGNY record. Some HAL years are impossible (1917, 2027) and are only clamped in the interface. |

Not yet addressed: G-01 to G-05, B-06, B-07, D-02 to D-10, S-01, S-04 to S-07, P-02 to P-05, M-*, C-*.

## 1. Trust and governance

| ID | Sev | Finding | Evidence |
|---|---|---|---|
| G-01 | C | The "Oracle" omnibar looks like AI but is a client-side keyword matcher. It never loads publications (`pubs = []`), adds an artificial 600 ms "thinking" delay and a typewriter effect, and states "données issues de l'analyse croisée HAL x base locale" and HCERES advice without backing. It scores `r.keywords`, a field that does not exist in the database. Users can mistake it for validated analysis. | `frontend/src/components/OracleOmnibar.jsx` (lines 34-111, 204-217) |
| G-02 | H | The API ranks individuals by output: top/second researcher by publication count in `/api/analytics/insights`; the Oracle answers "Expert n°1" by publication count; "isolated researchers" lists. This conflicts with the rule "never use researcher performance scoring" for new features. | `backend/main.py` (insights), `OracleOmnibar.jsx` |
| G-03 | H | `/api/analytics/health-score` is a weighted composite (0.30 / 0.25 / 0.20 / 0.15 / 0.10) with no formula disclosure in the response and no label distinguishing it from measured facts. | `backend/main.py` (health-score) |
| G-04 | H | No response carries sources, provenance, confidence or a reasoning summary. Verified facts, derived metrics and heuristics are returned in the same plain dicts. | all routes |
| G-05 | M | Matchmaking and bridges expose similarity percentages without the supporting publications. | `/matchmaking`, `/cluster-bridges` |

## 2. Correctness bugs

| ID | Sev | Finding | Evidence |
|---|---|---|---|
| B-01 | H | Matchmaking `candidate_categories` contains `"emerites"` but the stored category is `"émérite"`, so emeritus researchers are never suggested. | `main.py` line 758; `researchers` category counts |
| B-02 | M | After `GET /api/sync/hal` the status stays `syncing` forever (the worker never updates `sync_status`); the next scheduled loop iteration overwrites it. | `main.py` lines 222-227; `sync_worker.py` |
| B-03 | M | Per-batch HAL errors are printed and swallowed, but the loop then reports `completed`. | `sync_worker.py` (line 97), `main.py` (`_run_hal_sync_loop`) |
| B-04 | M | HAL fetch has no pagination: a 20-name batch returning more than 2000 documents is silently truncated. | `sync_worker.py` (`rows: 2000`) |
| B-05 | M | `/api/sync/status` embeds the whole ADUM `last_data` list after a sync. | `main.py` (`get_sync_status`) |
| B-06 | L | `backend/test_httpx.py` calls `get_aggregated_stats` without the required `db` argument. | `backend/test_httpx.py` |
| B-07 | L | Doctorants seeding crashed on `_id: {"$oid": ...}`; fixed locally (pop `_id`) but not yet committed. | `main.py` seed_data |

## 3. Data quality (live DB snapshot)

| ID | Sev | Finding | Figure |
|---|---|---|---|
| D-01 | H | No abstracts, DOI, idHal, ORCID, affiliations or URLs stored for publications. Semantic search and attribution cannot be evidence-grounded without them. | 0 of 2444 |
| D-02 | H | Keywords exist on a minority of publications; any keyword-based analytics (clustering, matchmaking) sees partial data. | 988 / 2444 (40%); 498 / 1137 since 2015 |
| D-03 | H | Name-based identity: publication attribution by substring; `_unique_id` is opaque; one person is stored twice (Richard DAPOIGNY, categories émérite and collaborateurs_benevoles). | `listic_author_ids` empty on 151 publications |
| D-04 | M | Year anomalies. | range 1917 to 2027; 30 before 1990; 1 after 2026 |
| D-05 | M | Probable duplicate publications (same normalised title, different `halId_s`). | 92 titles, 107 extra records |
| D-06 | M | Half of the projects have no members, so project involvement is invisible for them. | 16 / 32 |
| D-07 | M | `PÉRIODE` is free text; 5 of 32 do not parse as `YYYY-YYYY`. | 27 / 32 parse |
| D-08 | M | Doctorant data lives in two overlapping places (`researchers` 11 plus `doctorants` 29); supervisor affiliation has spelling variants (`IsTerre`, `ISTerre`). | 18 doctorants only in `doctorants` |
| D-09 | M | Richer source JSON (per-category person files with `hal_data`, `dblp_data`) and `Partners.json`, `datasets.json`, `Anciens_membres.json` are never loaded. | not read by any code |
| D-10 | L | `docType_s` includes `UNDEFINED` and `OTHER` for 101 records. | 22 + 79 |

## 4. Security

| ID | Sev | Finding | Evidence |
|---|---|---|---|
| S-01 | H | No authentication or authorisation on any route, including routes that write (`/api/sync/*`) and routes that call external services. Paid-model endpoints cannot be added safely until this exists. | `main.py` |
| S-02 | H | CORS `allow_origins=["*"]` with `allow_credentials=True`. | `main.py` (`CORSMiddleware` setup) |
| S-03 | M | State-changing operations on `GET` (`/api/sync/hal`, `/api/sync/adum`): trivially triggerable by any page or crawler. | `main.py` |
| S-04 | M | No rate limiting, quotas, audit log or request size bounds; `limit` on matchmaking is unbounded; free-text `keyword` is interpolated into a HAL query with only quote escaping. | `main.py`, `services/hal.py` |
| S-05 | M | The browser calls HAL directly (3 sites), bypassing any future backend control or caching. | `NetworkGraph.jsx` (lines 510, 631, 758) |
| S-06 | L | `requirements.txt` is unpinned; Docker uses Python 3.11 while the local venv is 3.14. | `backend/requirements.txt`, `Dockerfile` |
| S-07 | L | Personal data (name, email, phone, office) of staff and PhD students is served without access control; any profiling feature needs a documented purpose and lawful basis (see `.github/instructions/security.md`). | `researchers` collection |

No secrets were found committed in the files read; `.env` is ignored by `.gitignore`.

## 5. Performance and scalability

| ID | Sev | Finding | Evidence |
|---|---|---|---|
| P-01 | M | No indexes except `_id`; every publication lookup scans the collection (2444 documents today; acceptable now, not as the corpus grows). | database audit |
| P-02 | M | N+1 `count_documents` per researcher in cards, inconsistencies, insights, health-score; one `find` per candidate in matchmaking. | `main.py` lines 343, 597, 820, 995, 771 |
| P-03 | M | Live external calls on request paths without cache or retry (HAL, DBLP, theses.fr, website scrape). `/researcher/{uid}` makes two sequential live calls. | `main.py`, `services/*` |
| P-04 | L | All analytics recompute per call; clustering depends on request-time data. | `ml_clustering.py` |
| P-05 | L | Silent `to_list(n)` caps (300 / 500 / 1000 / 5000). | `main.py` |

## 6. Maintainability

| ID | Sev | Finding | Evidence |
|---|---|---|---|
| M-01 | M | `main.py` is a ~1060-line monolith holding routes, rules, scoring and seeding; module-global `db`; deprecated `@app.on_event`. | `main.py` |
| M-02 | M | Name normalisation duplicated in 5 modules (`names_match` substring semantics in 4). | `main.py`, `advanced_stats.py`, `ml_clustering.py`, `adum.py`, `listic_scraper.py` |
| M-03 | M | `lib/api.js` hardcodes `http://localhost:8000`; the compose frontend (nginx) has no proxy, so non-local deployment needs a code change. | `frontend/src/lib/api.js`, `nginx.conf` |
| M-04 | L | Default data paths point to a developer home directory. | `main.py` lines 23-33 |
| M-05 | L | Dead code: `CollaborationHeatmap.jsx`, `PhysicsBubbleChart.jsx` unimported; 5 backend routes unused by the frontend. | `docs/audit/architecture.md` |
| M-06 | L | No tests (backend or frontend), no CI configuration found, no lint step for the backend. | repo tree |
| M-07 | L | Documentation drift (React 18, router 6, DBLP XML, retry/caching, `ResearcherDetails.jsx`). | `docs/audit/architecture.md` section 8 |

## 7. Licensing and compliance

| ID | Sev | Finding |
|---|---|---|
| C-01 | M | Storing abstracts/full text and sending them to third-party model APIs needs a documented check of HAL/DBLP/publisher terms and of the model vendor's data-use terms. Nothing in the repo records this. |
| C-02 | M | Any recommendation about people (supervision, collaboration) is profiling of personal data under GDPR; it must stay explainable, contestable and must not feed personnel decisions. |

## 8. Consolidated priority

1. **Before any AI feature:** G-01 (retire or relabel the Oracle), D-01 to D-03 (enrich and resolve entities), S-01 to S-03 (auth, CORS, no GET side effects), P-01 (indexes).
2. **With the first feature:** G-04 (typed evidence contract), evaluation datasets, provider abstraction (skeleton already in `backend/intelligence/`).
3. **Opportunistic fixes:** B-01 to B-05, M-02, M-03.
