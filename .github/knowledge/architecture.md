# Architecture

Describes the **current** system (verified by audit) and the **target** layering. Details and evidence: `docs/audit/architecture.md`, `docs/audit/api.md`, `docs/audit/database.md`.

## Current system
- Frontend: React 19, Vite 7, Tailwind 3 (`frontend/`). Routes: `/`, `/network`, `/projects`, `/global-stats`, `/advanced`, `/researcher/:id`. Axios client with hardcoded `http://localhost:8000`.
- Backend: FastAPI (`backend/main.py`, `backend/services/*`), Motor/MongoDB `listic_db` with collections `researchers` (65), `projects` (32), `doctorants` (29), `publications` (2444).
- Ingestion: JSON seed on empty collections; HAL sync every 6 h into `publications`; ADUM/theses.fr sync every 24 h kept only in memory; several live per-request calls to HAL, DBLP, theses.fr and the LISTIC website.
- No authentication, no indexes besides `_id`, no tests.

## Target layering

```mermaid
flowchart TB
    UI[React UI<br/>evidence panels, review queue, NL analytics] --> API[FastAPI routers<br/>existing routes + /intelligence/*]
    API --> SVC[Intelligence services<br/>retrieval, briefs, attribution, analytics DSL, reports]
    SVC --> GOV[Governance<br/>Claim, Evidence, Provenance, validation gate]
    SVC --> PRV[Provider layer<br/>Model, Embedding, OCR, Reranker]
    SVC --> STORE[(Canonical store<br/>entities, snapshots, jobs, reviews, audit)]
    ING[Deterministic ingestion<br/>HAL, DBLP, OpenAlex, ...] --> STORE
    PRV --> V1[Hosted APIs]
    PRV --> V2[Local models]
```

Rules:
- Ingestion, identifier normalisation, pagination/retry, counts, exports and access control are deterministic and live outside the model layer.
- Models are reached only through the provider layer; provider selection comes from configuration; secrets stay server-side.
- Every result passes through the governance types before leaving the backend.
- A derived knowledge graph and GraphRAG are projections of the canonical store, not the system of record.
- New work lives in `backend/intelligence/` and `/intelligence/*` routers; existing routes are changed only for bug fixes or deprecation.

## Package map: `backend/intelligence/`
| Package | Purpose |
|---|---|
| `providers` | Abstract provider interfaces, registry, env-based config |
| `governance` | `Claim`, `Evidence`, `Provenance`, `ClaimKind`, validation helpers |
| `embeddings`, `retrieval`, `reranking` | Hybrid semantic search |
| `entity_resolution` | Identifier-first matching and review candidates |
| `document_intelligence` | Upload, OCR, extraction, page-level chunks |
| `topic_detection` | Topic discovery and evolution |
| `recommendations` | Explainable expertise/collaboration/funding suggestions |
| `graph` | Derived knowledge graph and graph retrieval |
| `agents` | Bounded, propose-only agents |
| `reports` | Source-grounded brief generation |
| `evaluations` | Metrics and golden-dataset runners |

Status: skeleton only (interfaces and stubs); nothing is wired into `main.py`.
