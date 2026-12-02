# LISTIC Dashboard — API Audit

Source: `backend/main.py` (v2.0.0). Snapshot taken before Phase 0: later changes (POST sync triggers, CORS allow-list, matchmaking category fix, status handling) are recorded in `limitations.md` section 0. All routes are unauthenticated; CORS was `*` with credentials at audit time. 24 paths, 25 operations. No `response_model` is declared on any route; request bodies are Pydantic models (`AggregatedRequest`, `ClusterRequest`, `BridgeRequest`).

Legend — **Live ext.**: calls an external service on every request (no cache, no retry). **Frontend**: whether a frontend file calls it (verified by grep of `api.get/post` and `fetch`).

## 1. Route inventory

| # | Method | Path | Params / body | Reads (Mongo) | Live ext. | Side effects | Frontend |
|---|---|---|---|---|---|---|---|
| 1 | GET | `/` | – | – | – | – | no |
| 2 | GET | `/api/sync/status` | – | counts of publications, doctorants, researchers | – | – | yes |
| 3 | GET | `/api/sync/hal` | – | – | – | **Starts HAL sync task; writes `publications`**; sets status `syncing` | yes |
| 4 | GET | `/api/sync/adum` | – | – | theses.fr | Fills in-memory `sync_status["adum"]` | yes (`/api/sync/${source}`) |
| 5 | GET | `/global-stats` | `start_year`, `end_year` | – | HAL facets (`structAcronym_s:"LISTIC"`) | – | yes |
| 6 | GET | `/researchers` | `category` | `researchers` (limit 1000) | – | – | yes |
| 7 | GET | `/projects` | – | `projects` (limit 1000) | – | – | yes |
| 8 | GET | `/project/{uid}` | uid = `_unique_id` or `NOM` | `projects` | HAL free-text search on project name | – | yes |
| 9 | GET | `/researcher/{uid}` | `start_year`, `end_year`, `keyword` | `researchers`, `doctorants` | HAL by author name, DBLP by name | – | yes |
| 10 | GET | `/api/researchers/cards` | – | `researchers`, `projects`, `doctorants`, **N+1 `count_documents` on `publications`** | – | – | yes |
| 11 | GET | `/api/researchers/{uid}/publications` | `start_year`, `end_year` | `publications` by `listic_author_ids` (limit 5000) | – | – | yes |
| 12 | GET | `/api/researchers/{uid}/phd-students` | – | `researchers`, `doctorants` (name matching) | – | – | yes |
| 13 | GET | `/api/doctorants` | `status` | `doctorants` (limit 500) | – | – | **no** |
| 14 | GET | `/api/adum/theses` | – | `doctorants` | theses.fr | – | **no** |
| 15 | POST | `/api/advanced/aggregated-stats` | `{researchers: [name], start_year?, end_year?}` | `publications`, `researchers`, `doctorants` | – | – | yes |
| 16 | GET | `/api/analytics/cluster` | `granularity` (float, default 0.5) | `researchers`, `publications`, `doctorants` | – | – | **no** |
| 17 | POST | `/api/analytics/cluster` | `{granularity, researcher_ids?}` | same | – | – | **no** |
| 18 | GET | `/api/analytics/data-sources` | – | `researchers`, `doctorants`, `projects`, `publications` (aggregation) | theses.fr + LISTIC website scrape | – | yes |
| 19 | GET | `/api/analytics/inconsistencies` | – | `researchers`, `doctorants`, `projects`, **N+1 `count_documents` on `publications`** | theses.fr | – | yes |
| 20 | GET | `/api/researchers/{uid}/matchmaking` | `limit` (default 5) | `researchers`, `publications` (one `find` per candidate researcher) | – | – | yes |
| 21 | GET | `/api/analytics/insights` | – | `researchers`, `publications` (aggregation plus **N+1 `count_documents`**) | – | – | yes |
| 22 | GET | `/api/analytics/yearly-stats` | – | `publications` (aggregation) | – | – | yes |
| 23 | POST | `/api/analytics/cluster-bridges` | `{granularity, researcher_ids?}` | via clustering | – | – | yes |
| 24 | POST | `/api/analytics/bridge-researchers` | `{ids_a: [uid], ids_b: [uid]}` | `publications` (limit 300), `researchers` | – | – | **no** |
| 25 | GET | `/api/analytics/health-score` | – | `researchers`, `doctorants`, `publications` (aggregations plus **N+1 `count_documents`**) | theses.fr + LISTIC website scrape (via `compare_*` helpers) | – | **no** |

## 2. Behaviour details that matter for new features

- **ID semantics.** `uid` is the researcher `_unique_id` (opaque 32-hex string; not `md5(name)`, see `database.md`). Detail routes fall back to matching on `name`/`NOM`, so a name string is also accepted as an identifier.
- **Publication attribution** exists only as `listic_author_ids` on `publications`, written by the HAL sync via a lowercase substring test of the researcher name inside each HAL author string. Projects and doctorants have **no stored links** to publications or researchers; links are recomputed per request via `names_match` (substring in either direction).
- **Project to publication** is never stored: `/project/{uid}` runs a live HAL text search on the project name/acronym.
- **Matchmaking** (`#20`) scores keyword Jaccard over `keyword_s`. `candidate_categories` contains `"emerites"` while the stored category is `"émérite"`, so emeritus researchers can never be matched.
- **Truncation limits** are silent: `.to_list(300)` in bridge-researchers, `to_list(500)` for doctorants, `rows=2000` in the HAL sync, `to_list(1000)` for researchers/projects.
- **Error model.** 404 is used for missing researchers/projects. External-call failures generally yield HTTP 200 with an `error` field or empty data. Sync batch errors are printed and swallowed.
- **Status bug.** `GET /api/sync/hal` sets `sync_status["hal"]["status"] = "syncing"` but the worker never resets it; the status stays `syncing` until the next scheduled loop iteration completes.
- **Payload bloat.** `/api/sync/status` spreads `sync_status["adum"]`, which includes the full `last_data` thesis list once an ADUM sync has run.
- **GET with side effects.** `/api/sync/hal` and `/api/sync/adum` trigger background work and outbound traffic on a plain GET, unauthenticated.

## 3. Derived metrics exposed by the API (governance relevant)

| Endpoint | Metric | Concern vs "no researcher performance scoring" |
|---|---|---|
| `/api/analytics/insights` | Top and second researcher by publication count, 3-year growth, isolated researchers | Ranks individuals by output; review before extending |
| `/api/analytics/health-score` | Composite lab score, weights 0.30 / 0.25 / 0.20 / 0.15 / 0.10 | Arbitrary weighted index; must be labelled *Derived Metric* with its formula |
| `/api/researchers/{uid}/matchmaking` | Jaccard percentage | Similarity, not performance; acceptable if labelled *Derived Metric* with shared keywords as evidence |
| `/api/analytics/cluster-bridges` | Inter-cluster keyword Jaccard | Same as above |

## 4. External API usage

| Service | Endpoint | Used for | Notes |
|---|---|---|---|
| HAL | `https://api.archives-ouvertes.fr/search/` | researcher publications, project text search, LISTIC facets, sync | Author-name queries (`authFullName_t`), not identifier-based; `rows` 100 / 500 / 2000 without cursor paging; debug `print` of requests |
| DBLP | `https://dblp.org/search/publ/api` | per-researcher DBLP counts | JSON, `h=500`, name-based, crude self-exclusion |
| theses.fr | `https://theses.fr/api/v1/theses/recherche` | PhD comparison (3 queries) | Not persisted |
| LISTIC website | `https://www.listic.univ-smb.fr/membres/` | member list comparison | Regex scraping; brittle to markup change |
| HAL from browser | same HAL endpoint | `NetworkGraph.jsx` (3 call sites) | Bypasses the backend entirely |

## 5. Suggested new route namespace (not implemented)

Keep existing routes untouched. Add a separate router under `/intelligence/*` (search, briefs, documents, analytics/query, recommendations, jobs) that returns typed responses with `sources`, `confidence`, `provenance` and `reasoning_summary` (see `backend/intelligence/governance`).
