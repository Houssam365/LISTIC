---
description: "Use when writing tests, evaluation datasets, metrics or CI for LISTIC. Covers pytest layout, network isolation, golden datasets, AI evaluation metrics and acceptance criteria."
applyTo: "**/test_*.py, backend/intelligence/evaluations/**"
---
# Testing instructions

## Current state
There is no test suite. `backend/test_httpx.py` is a broken script (missing `db` argument). Treat the first tests as part of Phase 0.

## Unit and integration tests
- Use `pytest` (with `pytest-asyncio` for Motor code) under `backend/tests/`; mirror package structure.
- Unit tests make **no network calls**: mock HAL, DBLP, theses.fr and provider adapters with recorded fixtures stored in `backend/tests/fixtures/`.
- Integration tests use a disposable MongoDB database (never `listic_db`) seeded from small fixtures.
- Cover deterministic logic first: name normalisation, entity matching rules, aggregation pipelines, query-plan validation (accept and reject cases), governance type invariants (every `Claim` has kind, sources, provenance).
- Provider adapters are tested against the abstract contract with a fake provider; swapping providers must not require feature-test changes.

## Golden datasets and evaluation
Stored under `backend/intelligence/evaluations/datasets/` (versioned, small, reviewed by domain experts). One dataset per area:
| Area | Content | Metrics |
|---|---|---|
| Retrieval | researcher-written queries with relevant/non-relevant judgements, including "no answer" queries | Recall@k, nDCG, no-result accuracy |
| Entity resolution | labelled duplicate / non-duplicate pairs | precision, recall (precision first) |
| Attribution | accepted/rejected project-publication links with evidence class | precision per evidence class |
| Recommendations | expert relevance and explanation-usefulness ratings | rating averages, diversity |
| Document extraction | annotated documents | field accuracy, table accuracy, page-citation correctness |
| Generated text | claim-level support annotations | citation coverage, unsupported-claim rate (hallucination rate) |
| Operations | per-run logs | latency percentiles, cost |

- Every evaluation run records dataset version, provider and model version, prompt version, date and metrics under `.github/memory/evaluations/`.
- Acceptance: an AI feature is not complete until its evaluation exists, beats the documented baseline (for example lexical search), and a regression run is part of CI or a documented manual gate.
- Model or prompt upgrades require a regression run on the same datasets before release.

## Frontend
- Run `npm run lint`; add component tests for evidence panels, badges for statement kinds, and `insufficient_evidence` states when those components are introduced.
