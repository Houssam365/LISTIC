# 0006 — Provider strategy: local first, EU-hosted second

Status: Accepted as an interim default (set on 2026-10-12 under delegated authority); the lab confirms or supersedes after the data-residency decision. Amended by 0009 (proposed): data tiers and free routes.

## Context
The corpus is small (about 2.4k public HAL records) and researcher and PhD-student records are personal data. Provider interchangeability is already enforced by ADR 0001, so the question is only which adapters to build and benchmark first. No keys or model weights are configured yet.

## Decision
1. **Lexical baseline first.** A BM25 retriever needs no provider and is the baseline every semantic result must beat.
2. **Embeddings: local open multilingual model** (e5 or bge-m3 class) behind `EmbeddingProvider`. Nothing leaves the machine, no key, no per-call cost; French and English are both needed.
3. **Generation: Mistral (EU-hosted) as the first hosted `ModelProvider`, off by default**, with a local runtime (Ollama or vLLM) as the second adapter for personal data and uploaded documents.
4. OpenAI, Anthropic and Gemini stay candidates. They are benchmarked on the same labelled sets for public data only (HAL titles and abstracts) before any adoption.
5. No provider is enabled by default. Enabling one needs environment configuration and a recorded licence and data-processing note (audit C-01).

## Consequences
- First adapters to implement: local embeddings and Mistral. Tests keep using the fake providers.
- Personal data and unpublished documents go only to local or EU-hosted providers.
- Choosing a different first provider changes configuration and one adapter, not feature code.
