# AI roadmap (summary)

Authoritative detail: `docs/audit/roadmap.md`. This file is the short version for agents.

## Order of work
| Phase | Theme | Contents |
|---|---|---|
| 0 | Foundation | Retire/relabel Oracle; auth, CORS, quotas, audit log; indexes; enriched HAL ingestion (abstract, DOI, idHal, affiliations) with pagination and retry; entity resolution; evidence contract; provider abstraction; evaluation harness; tests |
| 1 | Quick wins | Hybrid semantic search with evidence; entity briefs with citations; metadata enrichment review queue |
| 2 | MVP | NL analytics via allow-listed DSL; document workspace; project-publication attribution assistant |
| 3 | Differentiators | Topic map and evolution; expertise and supervision discovery; collaboration suggestions; funding monitoring; reports; alerts |
| 4 | Experiments | GraphRAG; bounded research agent; research-gap hypotheses; read-only MCP server |

## Gating rules
- A phase starts only when the previous phase's "done" statement holds and its evaluations exist.
- No feature ships without: sources, confidence, provenance, reasoning summary, and an evaluation with a baseline.
- GraphRAG needs a measured win over hybrid retrieval on a cross-entity benchmark.
- Agents are propose-only until a validation gate and replayable audit log exist.

## Evaluation targets per feature
| Area | Metrics |
|---|---|
| Retrieval | Recall@k, nDCG, no-result quality |
| Entity resolution | Pair precision and recall (precision first) |
| Attribution | Accept rate, precision per evidence class |
| Recommendations | Expert relevance review, diversity, explanation usefulness |
| Document extraction | Field accuracy, table accuracy, page-citation correctness |
| Generated text | Unsupported-claim rate, citation coverage, hallucination rate |
| Operations | Latency percentiles, cost per request |

## Open decisions
Providers to benchmark, data residency, governance owner, authentication method, evaluation labellers (see `docs/audit/roadmap.md` section 7).
