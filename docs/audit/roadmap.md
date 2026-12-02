# LISTIC Intelligence — Roadmap

Derived from the audit in this folder and from the user-provided study `SRC/listic_intelligence_2026_ai_opportunity_architecture_roadmap_study_*.pdf`. The study's description of the current system was user-reported; this roadmap is based on the **code-verified** audit (`architecture.md`, `limitations.md`). Where the study and the audit disagree, the audit prevails (see `architecture.md` section 8).

Product principle: an evidence-first research-intelligence layer integrated into the existing dashboard (semantic discovery, traceable briefs, governed analytics, reviewed enrichment, monitoring), **not** a floating chatbot, and **no** individual performance scoring.

## 1. Feature to phase map

| # | Feature (mission) | Phase | Hard prerequisites (from audit) | Measurable "done" |
|---|---|---|---|---|
| 1 | Semantic search | 1 | D-01 abstracts, D-03 identifiers, P-01 indexes, embedding provider choice | Recall@k and nDCG on researcher-written queries beat lexical baseline; "no result" returned when evidence is insufficient |
| 2 | Researcher intelligence | 1 | Attribution quality (D-03), evidence contract (G-04) | Claim-level citation coverage 100% of displayed insights; unsupported-claim rate tracked |
| 3 | Project intelligence (AI-assisted attribution, orphan detection) | 2 | Persisted project-publication links (none today), D-06 members, review queue | Accept/reject decisions stored as evaluation labels; attribution precision reported per evidence class |
| 4 | Document intelligence | 2 | Auth (S-01), upload policy, storage, OCR provider | Field accuracy and page-citation correctness on a labelled document set |
| 5 | Topic map | 3 | Abstracts plus embeddings, stable topic ids (clusters are positional today) | Topic stability across runs; human-judged label quality |
| 6 | Expertise discovery | 1 (search) and 3 (supervision queries) | Feature 1 plus entity resolution | Expert-reviewed relevance, explanation usefulness; no opaque score |
| 7 | Collaboration recommendation | 3 | Co-authorship graph on resolved identities; governance review (C-02) | Supporting publications and connecting topics shown for every suggestion; expert relevance review |
| 8 | Funding intelligence | 3 | Source ingestion (OpenAlex, OpenAIRE, Crossref, ORCID, OpenCitations, CORDIS, ANR), partner/funding entities | Alerts match genuinely new records; explainable match reasons |
| 9 | Natural-language analytics | 2 | Allow-listed query DSL, deterministic executor, indexes | Unsafe/invalid queries rejected; results reproduce dashboard totals |
| 10 | Research brief generation | 3 | Features 1, 2, 9 and provenance manifest | Every statement traceable to a source record; deterministic numbers equal dashboard values |
| 11 | GraphRAG | 4 | Reliable canonical graph; proof that hybrid RAG is insufficient | Beats hybrid retrieval on a defined cross-entity benchmark |
| 12 | Agentic workflows | 4 (propose-only agents defined in Phase 0) | All underlying tools, audit log, validation gate | Runs are replayable, budget-limited and approval-gated |

## 2. Phase 0 — Intelligence foundation (before any model call reaches users)

1. **Retire or relabel the Oracle** (G-01); decide the fate of researcher rankings in insights (G-02) and the health score (G-03) with the lab's governance owner.
2. **Security baseline:** authentication and roles, CORS allow-list, convert sync triggers to `POST` behind auth, secret handling, quotas and audit log (S-01 to S-04).
3. **Data foundation:** indexes (`database.md` section 6); persist abstract, DOI, idHal, language, affiliations, URL from HAL with cursor pagination and retry; persist ADUM results; store raw source snapshots with timestamp.
4. **Entity resolution:** stable ids, alias table (name variants, idHal, ORCID), duplicate-person report (D-03), publication de-duplication candidates (D-05), all merges reviewed by a human.
5. **Evidence contract:** typed `Claim` / `Evidence` / `Provenance` with kind in {verified fact, derived metric, AI inference, hypothesis} (implemented as a skeleton in `backend/intelligence/governance`).
6. **Provider abstraction:** `ModelProvider`, `EmbeddingProvider`, `OCRProvider`, `RerankerProvider` behind a registry configured by environment (skeleton in `backend/intelligence/providers`).
7. **Evaluation harness:** golden datasets (queries with relevance judgements, labelled duplicate pairs, accepted/rejected links) and metric functions (skeleton in `backend/intelligence/evaluations`).
8. **Tests and CI:** pytest for the existing deterministic logic, ingestion fixtures, a minimal CI job.

Done when: every displayed entity field can name its source; imports are replayable; secrets never reach the browser; swapping the model provider requires no feature-code change.

**Progress (2026-10-12):** items 5, 6, 7 have skeletons with tests (`backend/intelligence/`, `backend/tests/`); item 8 is started (pytest, no CI yet). In item 2, the CORS allow-list and POST sync triggers are done, authentication is not. In item 3, indexes and enriched HAL ingestion are done (abstract 58%, DOI 35% coverage); ADUM persistence and raw snapshots are not. In item 4, the matching, alias and duplicate-candidate code and a read-only report exist (`backend/intelligence/entity_resolution/`, results in `limitations.md` section 0); the sync now stores high-confidence author links with their methods, while merges and low-confidence links still wait for a human review queue. Item 2 has an interim bearer-token gate on the sync triggers (ADR 0007). Item 1: the Oracle is not mounted (ADR 0008); ranking decisions stay with the governance owner. Feature 1 has its lexical baseline and evaluation runner (`backend/intelligence/retrieval/lexical.py`, `evaluations/runner.py`); the lab-written query set and any embedding provider are still missing.

## 3. Phase 1 — Quick wins

- Hybrid retrieval (BM25/lexical + one multilingual embedding model + reranker) over publications, projects and researchers; `/intelligence/search` returns entity cards with matched passages and "why matched". Start with in-process vector search (the corpus is about 2.4k publications); keep the vector store behind an interface.
- Evidence-grounded entity briefs for researcher/project/topic.
- Metadata enrichment candidates (DOI, ORCID, ROR, OpenAlex ids) in a **review queue**; nothing is written automatically.

Done when: benchmark queries beat lexical-only search, every summary statement links to evidence, and no enrichment writes without validation.

## 4. Phase 2 — AI MVP

- Natural-language analytics: LLM produces an allow-listed query plan, the user previews it, a deterministic executor computes results and chart data, the explanation cites the plan.
- Document workspace: upload, OCR/layout, entity linking, grounded Q&A with page citations; originals, owner and licence preserved.
- Project to publication attribution assistant: DOI/project-id rules, author overlap, co-authorship, keywords, semantic similarity, with reason codes and confidence bands; accepted or rejected decisions feed evaluation.

## 5. Phase 3 — Differentiated intelligence

Topic map and evolution; explainable expertise and supervision discovery; collaboration and bridge suggestions with supporting publications; funding and call monitoring (official APIs only); editable annual/project reports as Markdown, PDF, DOCX with a provenance manifest; alert subscriptions with de-duplication.

## 6. Phase 4 — Experiments (only after measured need)

Derived knowledge graph and GraphRAG (use graph retrieval only when it improves answer quality), bounded research agent, research-gap hypotheses (always labelled *Hypothesis* with counter-evidence), read-only MCP server for approved clients.

## 7. Decisions needed from the lab

| Decision | Options | Impact |
|---|---|---|
| Default model providers to benchmark | OpenAI, Anthropic, Gemini, Mistral, local (vLLM / Ollama) | Interim: local embeddings first, Mistral (EU) as first hosted model, others benchmarked on public data (ADR 0006) |
| Data residency and licensing | EU-hosted or local-only for personal data and unpublished documents | Which providers are permitted for documents |
| Governance owner | named person/committee | Proposed: lab director with scientific council, advised by the DPO (ADR 0008) |
| Authentication method | university SSO vs local accounts | Interim: SSO (OIDC) target, bearer token on sync routes meanwhile (ADR 0007) |
| Evaluation labellers | named domain experts | Phase 1 acceptance |

## 8. What this roadmap deliberately does not do

No chatbot widget, no autonomous data modification, no researcher quality/potential/productivity scores, no browser-driving agents, no vendor-specific code in feature modules, no GraphRAG or multi-agent orchestration before the canonical graph and evaluation baselines exist.
