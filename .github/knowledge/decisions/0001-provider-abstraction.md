# 0001 — Provider abstraction for all model access

Status: Accepted (from the project mission statement).

## Context
The platform needs generation, embeddings, OCR/layout parsing and reranking. Vendors and local runtimes (OpenAI, Gemini, Claude, Mistral, vLLM, Ollama) differ in cost, data terms, regional hosting and capability, and change quickly. The audit found no model access in the code today.

## Decision
Feature code depends only on `ModelProvider`, `EmbeddingProvider`, `OCRProvider`, `RerankerProvider` (`backend/intelligence/providers`). Concrete adapters are registered by name and selected from environment configuration. Vendor SDKs are imported only inside adapter modules. Domain logic never stores vendor-specific agent or conversation state.

## Consequences
- Adapters can be swapped or compared on the same evaluation set without touching features.
- Capabilities that differ across vendors are modelled as declared capabilities with explicit fallbacks, not as feature-code branches.
- Per-run records store provider name, model id and version, cost and latency.
- Secrets are read by a secret-manager abstraction, never from request payloads or the frontend.
- A hosted-agent API may be used inside an adapter, but its state is not the system of record.
