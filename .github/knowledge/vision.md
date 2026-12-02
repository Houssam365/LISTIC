# Vision

## Mission
Turn the LISTIC dashboard from a bibliometric **Research Dashboard** into an evidence-first **Research Intelligence Platform** for the LISTIC laboratory (Université Savoie Mont Blanc). Users should be able to discover expertise, understand projects, analyse research activity, explore knowledge graphs, process documents, monitor funding, generate reports and perform semantic research, without relying on a generic chatbot.

## Principles
1. **Evidence first.** Every AI output carries sources, confidence, provenance and a reasoning summary. If evidence is insufficient the system says so; it never fills gaps.
2. **Four kinds of statement, never mixed:** Verified Fact, Derived Metric, AI Inference, Hypothesis (see `research-intelligence.md`).
3. **Deterministic core, probabilistic edge.** Ingestion, identifiers, counts, charts and exports are deterministic. Models operate behind typed interfaces. An LLM may *propose* a query plan, merge, link or report; deterministic code validates and executes; a human approves canonical writes.
4. **Vendor independence.** Feature code depends on `ModelProvider`, `EmbeddingProvider`, `OCRProvider`, `RerankerProvider`, never on a vendor SDK. OpenAI, Gemini, Claude, Mistral and local models are interchangeable.
5. **No individual performance scoring.** The platform supports scientific discovery, not employment, promotion or personnel evaluation. No ranking of researchers by quality, potential, productivity or inferred value.
6. **Explainability over opacity.** Rankings of experts or collaborations show the supporting publications, topics and graph paths; no black-box scores.
7. **Measured or not done.** An AI feature is complete only when evaluations for retrieval quality, attribution accuracy, hallucination rate, citation coverage, latency and cost exist.
8. **Integrate, do not bolt on.** Results appear in the existing entity pages and network views as evidence panels and actions.

## Non-goals
Chatbot widgets, autonomous data modification, browser-driving agents, voice assistants as a core feature, GraphRAG or multi-agent orchestration before the canonical graph and evaluation baselines exist.

## Where things stand
Phase 0 (foundation) has not been completed: see `docs/audit/limitations.md` and `docs/audit/roadmap.md`. The `backend/intelligence/` package currently contains only abstractions and stubs.
