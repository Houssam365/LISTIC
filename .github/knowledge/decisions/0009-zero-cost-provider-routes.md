# 0009 — Zero-cost provider routes and data tiers

Status: Proposed (drafted 2026-11-30; the lab confirms or edits). Amends 0006: the local-first order is unchanged, this record adds which free routes are allowed and for which data.

## Context
- Source: the "Lawful Zero-Cost LLM Intelligence & Compute Map" (research date 2026-11-30). It calls itself a planning map and says quotas, catalogs and regional rules are volatile. Figures below are quoted from it, not verified by us; recheck the provider's official page before each use.
- `default_registry` is empty: no adapter exists and no provider is configured (ADR 0006).
- The corpus mixes public HAL records with personal data (researchers, PhD students, uploaded documents). Audit item C-01 (licence and vendor data-use terms) is still undocumented.

## Decision
1. **Two data tiers.**
   - Tier P, public: HAL titles, abstracts and keywords of public records, public project descriptions.
   - Tier S, personal or unpublished: researcher and PhD-student records, uploaded documents, anything not public.
   - Tier P may go to any provider whose terms are recorded (0006 item 5). Tier S goes only to a local runtime or an EU-hosted provider on paid or no-training terms. A free tier never receives Tier S: none has a recorded data-use note, and the map flags Gemini's unpaid service as unsuitable for confidential data.
2. **Free hosted routes are evaluation capacity, not services.** They are used to benchmark on the labelled sets (Tier P) and for developer experiments. No user-facing feature depends on one. With no provider available a feature falls back to the lexical baseline or returns `insufficient_evidence` (ADR 0002).
3. **One generic adapter for the OpenAI-compatible family.** A single `ModelProvider` adapter (base URL and model from settings, key from `SecretProvider`) covers the services the map lists as OpenAI-compatible (Groq, NVIDIA NIM, OpenRouter, Z.ai, SambaNova) and the local runtimes (Ollama at `http://localhost:11434/v1`, vLLM). Switching route is configuration only (ADR 0001). Cloudflare Workers AI and Cohere use their own APIs and get a separate adapter only if a benchmark justifies it. The Mistral adapter of 0006 is unchanged.
4. **Guards in free mode.**
   - OpenRouter: accept only model ids ending in `:free`; a fallback to a paid model is billable.
   - Each free route runs behind a `QuotaPolicy` set below its published limit.
   - Run records keep provider, model and cost (ADR 0001).
   - One account per provider; no shared credentials and no key rotation to evade quotas.
5. **Routes for Tier P benchmarking** (allowance as stated in the map):

   | Route | Stated free allowance | Use for LISTIC |
   |---|---|---|
   | Groq | e.g. 30 RPM, 1,000 RPD for GPT-OSS and Qwen; organisation-level, no SLA | first benchmark route |
   | NVIDIA NIM | about 40 RPM; prototyping only, production needs a partner endpoint or self-hosted NIM | evaluation only |
   | OpenRouter `:free` | 20 RPM, 50 requests/day (1,000/day after $10 of purchases, which is not free) | fallback test, stay under 50/day |
   | Cloudflare Workers AI | 10,000 Neurons/day, no overage on the free plan | light Tier P tasks, if its models score well |
   | Z.ai Flash | $0 models, no published numeric limit | optional, read the console limits first |
   | Cohere evaluation key | 1,000 calls/month; evaluation only | embedding or rerank comparison only |
   | SambaNova | 20 RPD per model | smoke test only |
   | Mistral free mode | allowance shown only in the admin panel | experiments; production on a paid account per 0006 |

6. **Excluded or constrained.**
   - Gemini free tier: per the map, its terms require Paid Services when a client is available to users in the EEA, Switzerland or UK. The dashboard is used in France, so no free Gemini in any deployed feature; use a billing-enabled project or another route.
   - Not recurring-free: Hugging Face Inference Providers (no included credit), Fireworks ($1 once), Cerebras ($5 for 30 days, card required), Google Cloud trial credit (cannot pay for Gemini or Vertex since 2026-11-16). GitHub Models is retired (2026-07-30).
7. **Compute.** Local embeddings of about 2.4k records run on CPU, so no free GPU is needed. Kaggle (about 30 GPU hours per week) or Modal ($30 per month, Model APIs excluded) are for benchmarking larger open models on Tier P data only; they are notebooks and serverless jobs, not a serving path. Research-credit programmes (for example Modal for Academics, up to $10,000) need an application by the lab and are not assumed.
8. **Local models for Tier S.** Size depends on the machine (map guidance: about 4B at 6-8 GB VRAM, 9-14B at 12-16 GB, 27B-class at 24 GB, GPT-OSS 20B in 16 GB). Record each checkpoint's licence in the 0006 item 5 note: Qwen 3.8 and GPT-OSS are Apache-2.0 and Phi-4 is MIT per the map; Llama and Gemma use custom licences that need review.

## Consequences
- Implementation order stays: local embeddings, then the OpenAI-compatible adapter (it serves Ollama and every free route), then Mistral. Tests keep using the fake providers.
- A configured provider is recorded with the tier it may receive; code that sends Tier S text to a provider not marked for it must fail.
- Free quotas change: each benchmark record states the date the provider's official page was checked.
- Open for the lab: the machine available for a local model, whether Tier P prompts may go to non-EU free services, and the C-01 terms check.
