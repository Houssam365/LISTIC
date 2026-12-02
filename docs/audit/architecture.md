# LISTIC Dashboard — Architecture Audit

## 0. Scope and method

- **Snapshot:** this document describes the code before Phase 0 changes (CORS, POST sync triggers, indexes, HAL pagination and enrichment). Resolutions are listed in `limitations.md` section 0.
- **Audited state:** git `main` at `1278d1c` plus local uncommitted changes (`backend/main.py` doctorants `_id` fix, `run.cmd`, `podman.cmd`).
- **Method:** every file under `backend/`, `frontend/src/`, `listic-database/` and the root compose file was read. The running MongoDB (`listic_db`) was queried **read-only**. Nothing is assumed from READMEs; where a README disagrees with code, the code wins (see section 8).
- **Provided input:** `SRC/listic_intelligence_2026_ai_opportunity_architecture_roadmap_study_*.pdf` was read. It states that its description of the existing system is *user-reported, not code-verified*. This audit supplies the code-verified facts and the claims it listed are checked in section 8.
- **Not verified:** behaviour of the Docker/Podman compose path (only the native Mongo + uvicorn + Vite path was run), HAL/theses.fr/DBLP availability and rate limits, production deployment.

## 1. Runtime topology

```mermaid
flowchart LR
    B[Browser<br/>React 19 SPA] -->|axios, baseURL hardcoded<br/>http://localhost:8000| API[FastAPI<br/>backend/main.py :8000]
    B -->|direct fetch x3<br/>NetworkGraph.jsx| HAL[(HAL API<br/>api.archives-ouvertes.fr)]
    API -->|Motor| M[(MongoDB listic_db<br/>:27017)]
    API -->|httpx, live per request| HAL
    API -->|httpx, live per request| DBLP[(dblp.org)]
    API -->|httpx, live per request| TH[(theses.fr API)]
    API -->|httpx + regex, live| WEB[(listic.univ-smb.fr/membres)]
    JSON[listic-database/*.json] -->|seed_data on startup<br/>only if collection empty| M
    API -.->|background loops| SYNC[HAL sync 6h / ADUM sync 24h]
```

| Component | Facts (verified) |
|---|---|
| Frontend | React 19, Vite 7, Tailwind 3, react-router-dom 7, axios, recharts, `@xyflow/react`, `react-force-graph-2d/3d`, `three`, framer-motion, pptxgenjs, dagre, lucide-react. Dev server `:5173`; compose image = Vite build served by nginx on `:80` (mapped `5173:80`), SPA fallback only, **no API proxy**. |
| Backend | FastAPI app "LISTIC Dashboard API" v2.0.0, single file `backend/main.py` (about 1060 lines) plus `backend/services/*`. Motor (async Mongo), httpx, pandas, scikit-learn, numpy, bs4, lxml. `requirements.txt` is **unpinned**. Image `python:3.11-slim`; local venv runs Python 3.14. |
| Database | MongoDB, DB name hardcoded `listic_db`. Local run: native `mongod` on `27017`. Compose: service `mongodb` (image built from `listic-database/Dockerfile` = `FROM mongo:latest`), host port `27018`. |
| Auth | **None.** CORS `allow_origins=["*"]` with `allow_credentials=True`. |
| Background work | Two `asyncio` loops started in `@app.on_event("startup")`: HAL sync every 6 h, ADUM sync every 24 h. No queue, no job table, no persistence of job state. |

## 2. Backend module map

| Module | Responsibility | External calls | Persists to Mongo |
|---|---|---|---|
| `main.py` | App, CORS, models, all 25 route operations, seeding, sync loops, inconsistency rules, insights, health score, matchmaking | via services | `researchers`, `projects`, `doctorants` (seed); reads `publications` |
| `services/hal.py` | `get_hal_stats` (author name), `get_project_stats` (project acronym, free text), `get_listic_stats` (facets `structAcronym_s:"LISTIC"`) | HAL search API | no |
| `services/dblp.py` | `get_dblp_stats` by name | `dblp.org/search/publ/api` (JSON, `h=500`) | no |
| `services/sync_worker.py` | `sync_hal_publications()`; batches of 20 names, `rows=2000`; upsert by `halId_s`; sets `listic_author_ids` by substring match on names | HAL | `publications` |
| `services/adum.py` | Three theses.fr queries for LISTIC, normalise, compare with `doctorants` | theses.fr | no (kept in memory in `sync_status["adum"]["last_data"]`) |
| `services/listic_scraper.py` | Regex scrape of LISTIC members page; compare with `researchers` | listic.univ-smb.fr | no |
| `services/ml_clustering.py` | TF-IDF over publication keywords plus PhD subject words per researcher, Ward agglomerative clustering, cluster naming from top terms | none | no |
| `services/advanced_stats.py` | Aggregated stats for a set of researchers; collaboration pairs, triples, co-supervision, unconnected | none | no |

`backend/test_httpx.py` is a 9-line script calling `get_aggregated_stats` without its `db` argument; there is **no test suite**.

Name normalisation (`normalize_name` / `names_match`, substring either way) is **duplicated** in `main.py`, `advanced_stats.py`, `ml_clustering.py`, `adum.py`; `listic_scraper.py` has its own `_norm`.

## 3. Data flows

### A. Seed (JSON to Mongo)
`startup` -> `seed_data()` -> for each of `researchers`, `projects`, `doctorants`: if the collection is empty, load JSON from `DATA_PATH_RESEARCHERS|PROJECTS|DOCTORANTS` (defaults point to `/home/skudo/Desktop/LISTIC/...`, so they only work through compose or env override) and `insert_many`. Never updates an existing collection, so editing the JSON files has no effect after the first seed. Files consumed: `listic personnes/listic_personnes.complete_structure.json` (researchers), `listic_projet/listic_projets.complete_structure.json` (projects), `listic personnes/listic_personnes.doctorants.json` (doctorants). The per-category person files, per-type project files, `Partners.json`, `datasets.json` and `Anciens_membres.json` are **not read by any backend or frontend code**.

### B. HAL publication sync (the only persisted external ingestion)
Every 6 h or `GET /api/sync/hal` -> `sync_hal_publications()` -> for each batch of 20 researcher names query `authFullName_t:("n1" OR ...)` with `rows=2000` (no pagination) -> upsert into `publications` by `halId_s` -> set `listic_author_ids` for every researcher whose lowercase name is a substring of any author string. Fields stored: `halId_s`, `title_s`, `producedDateY_i`, `docType_s`, `authFullName_s`, `journalTitle_s`, `keyword_s`, `last_synced`, `listic_author_ids`. **Not fetched:** abstract, DOI, idHal, ORCID, affiliations, URL, language, funders, project identifiers.

### C. ADUM / theses.fr
Every 24 h or `GET /api/sync/adum` -> result stored **only in process memory** and returned inside `/api/sync/status`. Lost on restart. `GET /api/adum/theses` and the inconsistency/data-source endpoints call theses.fr again live.

### D. Live per-request external calls (not cached, no retry)
`/global-stats`, `/project/{uid}`, `/researcher/{uid}` (HAL plus DBLP), `/api/adum/theses`, `/api/analytics/data-sources` (theses.fr plus website scrape), `/api/analytics/inconsistencies` (theses.fr), `/api/analytics/health-score` (theses.fr plus website scrape). Failures return HTTP 200 with an `error` field or empty data; there is no retry, back-off or caching.

### E. Compute-on-request analytics
Clustering, bridges, aggregated stats, insights, yearly stats, health score, inconsistencies and matchmaking all recompute from Mongo on each call. There are **no indexes** other than `_id`, and the pattern "one `count_documents` per researcher" (N+1) appears in `/api/researchers/cards`, `/api/analytics/inconsistencies`, `/api/analytics/insights` and `/api/analytics/health-score`; matchmaking runs one `find` per candidate.

### F. Frontend-side flows
- `lib/api.js`: axios instance, `baseURL: 'http://localhost:8000'` (hardcoded).
- `NetworkGraph.jsx` calls the HAL API **directly from the browser** in three places.
- `lib/exportUtils.js` produces JSON/CSV in the browser; `ReportModal.jsx` generates PPTX in the browser (pptxgenjs).
- `OracleOmnibar.jsx` (Ctrl/Cmd+K) is a **client-side keyword matcher**, not an AI feature (details in `limitations.md`).

## 4. Frontend routes (`App.jsx`)

| Route | Page | Backend endpoints used |
|---|---|---|
| `/` | `Home.jsx` | `/api/researchers/cards`, `/researchers` |
| `/network` | `NetworkGraph.jsx` (932 lines) with `GraphCustomNode`, `NetworkSubNav`, `Galaxy3D`, `nodes/*` | `/researchers`, `/projects`, `/researcher/{id}`, `/api/researchers/cards` and `/api/advanced/aggregated-stats` (via `Galaxy3D`), plus 3 direct browser calls to HAL |
| `/projects` | `ProjectDashboard.jsx` + `ExportWidget` | `/projects`, `/project/{uid}` |
| `/global-stats` | `GlobalDashboard.jsx` + `ExportWidget` | `/global-stats` |
| `/advanced` | `AdvancedDashboard.jsx` (tabs: overview, cards, collaborations, inconsistencies, clustering, datasources; includes MatchmakingPanel) + `IntelligenceSummary`, `WorldClassBubbleChart`, `TimeMachineSlider`, `ReportModal` | cards, aggregated-stats, insights, inconsistencies, sync/status, sync/hal|adum, yearly-stats, data-sources, cluster, cluster-bridges, matchmaking |
| `/researcher/:id` | `Dashboard.jsx` + `ExportWidget` | `/researcher/{id}`, `/api/researchers/{id}/publications`, `/phd-students` |

Global components: `Navbar`, `OracleOmnibar`. `CollaborationHeatmap.jsx` and `PhysicsBubbleChart.jsx` are **not imported by any file** (dead code). Backend routes that no frontend file calls: `/api/doctorants`, `/api/adum/theses`, `GET|POST /api/analytics/cluster`, `/api/analytics/bridge-researchers`, `/api/analytics/health-score`.

## 5. Configuration and deployment

| Variable | Used by | Default |
|---|---|---|
| `MONGODB_URL` | backend | `mongodb://localhost:27017` |
| `DATA_PATH_RESEARCHERS`, `DATA_PATH_PROJECTS`, `DATA_PATH_DOCTORANTS` | seeding | `/home/skudo/Desktop/LISTIC/...` (developer-specific) |

Root `docker-compose.yml`: `mongodb` (volume `mongo_data`, healthcheck via `mongosh`), `backend` (`8000`, mounts `./listic-database:/app/data`), `frontend` (`5173:80`). The frontend image does not know the backend URL (hardcoded `localhost:8000` works only when the browser runs on the same host).

## 6. Where AI plugs in (opportunities mapped to existing code)

| Existing capability | Weakness today | AI/intelligence opportunity (propose-only until validated) |
|---|---|---|
| Keyword Jaccard matchmaking (`/matchmaking`) | 44% of 2015+ publications have keywords, none have abstracts; no embeddings | Semantic similarity over abstracts plus keywords with evidence passages |
| TF-IDF/Ward clustering (`/api/analytics/cluster`) | Keyword-only, labels from top terms | Embedding clustering with stable topic IDs and temporal tracking (topic map, emerging topics) |
| Name substring linking (publications to researchers, projects to publications) | False positives and negatives (hyphens, initials, order); 151 publications unattributed | Identifier-first entity resolution (idHal, ORCID, DOI) with reviewable candidate links |
| Project to publication link (`get_project_stats`: acronym free-text HAL query live) | Misses indirect acknowledgement, not persisted | Attribution assistant: DOI/project-ID rules, author overlap, topic similarity, human accept/reject |
| `OracleOmnibar` | Not AI, ignores publications, claims HAL provenance | Replace by governed hybrid search plus NL-analytics compiled to allow-listed queries |
| `/api/analytics/inconsistencies` | Rule-based only | Keep rule-based as deterministic checks; add AI-proposed fixes as separate, labelled suggestions |
| `ReportModal` (PPTX) | Fixed templates, browser-side | Source-grounded brief generation with provenance manifest |
| `Partners.json`, `datasets.json`, `Anciens_membres.json` | Unused | Partner/Funding/Dataset entities for GraphRAG and funding matching |

## 7. Frontend/backend coupling risks for the intelligence layer

- All routes are open and unauthenticated; adding paid-model endpoints requires auth, quotas and audit logging first.
- Endpoints return heterogeneous ad-hoc dicts; there are no `response_model`s (Pydantic is used only for the request bodies `AggregatedRequest`, `ClusterRequest`, `BridgeRequest`), so evidence/provenance fields must be introduced as a new typed contract.
- `main.py` holds a module-global `db`; new code should receive dependencies through FastAPI `Depends` so it can be tested.

## 8. Claim verification

| Claim | Source | Verified result |
|---|---|---|
| React 18, router v6 | README / TECHNICAL.md | **False**: React 19, react-router-dom 7 |
| DBLP XML parsing | TECHNICAL.md | **False**: DBLP JSON API |
| Retry logic and caching on external calls | TECHNICAL.md | **False**: none present |
| `ResearcherDetails.jsx` | TECHNICAL.md | **False**: file does not exist (`Dashboard.jsx` serves `/researcher/:id`) |
| MongoDB optional | Study (user-reported) | **False in practice**: backend startup, sync and most endpoints need Mongo |
| Fuzzy deduplication | Study (user-reported) | **Not found**: only exact `halId_s` upsert and substring name matching; 92 normalised titles appear more than once (107 extra records) |
| Acronym-based project/publication linking | Study (user-reported) | **Partially**: live free-text HAL search by project name/acronym in `/project/{uid}`; no persisted link |
| Orphan-project detection | Study (user-reported) | **Partially**: only `project_no_members` in inconsistencies; no "project without publications" check |
| HAL paging/retry/rate-limit handling | Study (user-reported) | **Not found** |
| CSV export | Study (user-reported) | **Confirmed** (browser-side, `exportUtils.js`) |
| Co-authorship graph | Study (user-reported) | **Confirmed** (`advanced_stats.compute_collaborations`, `NetworkGraph.jsx`) |
