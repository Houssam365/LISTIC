# Research intelligence: rules for producing and presenting insights

## 1. The four statement kinds
Every statement shown to a user or stored in memory is exactly one kind. Kinds are never merged into one sentence, card or number.

| Kind | Definition | Required fields | UI badge |
|---|---|---|---|
| `verified_fact` | Read directly from a source record | source record id/URL, retrieval time | Source fact |
| `derived_metric` | Deterministic computation over verified facts | formula or query id, input record ids, code version | Deterministic calculation |
| `ai_inference` | Model statement grounded in cited evidence | evidence list, model id and version, prompt id, confidence, reasoning summary | AI inference |
| `hypothesis` | Model suggestion without direct evidence | rationale, supporting and counter-evidence if any, confidence | Hypothesis |

A fifth state, **human-validated**, is an attribute added after a reviewer accepts an inference; it does not turn an inference into a fact retroactively.

## 2. Output contract (every AI output)
- `sources`: list of evidence records (entity type, id, URL, passage or page, retrieval time).
- `confidence`: calibrated band (`high`, `medium`, `low`) plus optional numeric value with its method; never a bare model-reported probability.
- `provenance`: source systems, retrieval time, transformation versions, model and prompt versions.
- `reasoning_summary`: short, user-readable justification that cites the evidence; not a raw chain of thought.
- If evidence is insufficient, return `insufficient_evidence` with what was searched. Never return unsupported results.

## 3. Search and expertise discovery
- Retrieval is hybrid (lexical plus embeddings, reranked), multilingual, restricted to indexed LISTIC records.
- Results are grouped by researcher/project/publication with matched passages and why-matched explanations.
- Expert lists show supporting publications and projects, ordered by relevance of evidence to the query. They are **not** a quality ranking and carry no individual score.

## 4. Attribution and entity resolution
- Candidate links combine identifiers (DOI, project id in acknowledgements, idHal, ORCID), author overlap, co-authorship, keywords and semantic similarity.
- Each candidate shows reason codes and a confidence band; accept/reject decisions are stored and become evaluation labels.
- Precision outranks recall for canonical merges; low-confidence candidates stay proposals.

## 5. Natural-language analytics
- The model outputs a query plan in an allow-listed DSL (or a constrained Mongo aggregation); it never executes anything itself.
- The backend validates the plan against the allow-list and field whitelist, shows it to the user, executes it deterministically, and returns table/chart data. The narrative explanation is a separate `ai_inference` or `derived_metric` statement citing the plan.

## 6. Recommendations (collaboration, funding, supervision)
- Always explain: why it exists, which publications support it, which topics connect the parties.
- Descriptive and discovery-oriented only. Forbidden: scores or rankings of researcher quality, potential, productivity or inferred value; use in hiring, promotion or evaluation.
- Collaboration suggestions are labelled `ai_inference` or `hypothesis` and can be dismissed or contested.

## 7. Reports and briefs
- Numbers come from deterministic queries; prose is generated from cited records; the report ships with a provenance manifest and an editable draft.
- Generated reports reproduce the dashboard totals exactly.

## 8. Known weaknesses of today's analytics (do not build on without review)
Keyword-only clustering (40% keyword coverage), substring name matching, `/insights` researcher ranking, composite health score, Oracle omnibar. See `docs/audit/limitations.md` (G-01 to G-05).
