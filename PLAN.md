# RAG Explorer — Implementation Plan

Goal: an interactive, fully simulated RAG pipeline for teaching (self-study + live presenting). See `CLAUDE.md` for the decisions and architecture rules.

## Status

M1–M6 are implemented (see git log). Open ideas: hybrid/BM25 search, metadata filters/guardrails, more preset questions, a guided tour that chains the presets.

## Milestones

### M1 — Scaffold
- Vite + React + TS, ESLint, Vitest, git repo.
- Base layout shell, theme tokens (light/dark), no styling framework (plain CSS modules / CSS variables).

### M2 — Simulation engine (`src/sim/`)
- `types.ts` — `Doc`, `Chunk`, `Vector`, `PipelineConfig`, `Trace`, `StageRecord`.
- `corpus.ts` — fictional company handbook ("Northwind Loop GmbH"-style invented company), ~6 docs.
- `dimensions.ts` — named toy dimensions + keyword lexicons; 2D projection angles.
- `chunking.ts` — fixed (size/overlap), sentence, paragraph, recursive, semantic (+ adjacent-similarity curve).
- `embedding.ts` — text → named-dimension vector, cosine, 2D projection.
- `retriever.ts` — top-k over the index.
- `reranker.ts` — simulated cross-encoder (joint query/chunk scoring with term overlap + phrase/intent bonus).
- `scripted.ts` — preset questions with scripted rewrite / HyDE outputs; template fallback.
- `llm.ts` — answer composed from the chunks present in context, with citations; "I don't know" when nothing relevant.
- `pipeline.ts` — `runPipeline(config, question, memory) → Trace`.
- Vitest: chunkers, cosine/retrieval, reranker, and one on/off test per preset question.

### M3 — Core UI
- Pipeline canvas (SVG): nodes per component, toggles, disabled nodes greyed/bypassed, animated packets along edges while a run is replayed.
- Chat panel: preset question chips + free text, chat history (memory).
- Inspector panel: selected node → explanation (from `src/content/`) + that node's input/output for the current trace.

### M4 — Component playgrounds (inside inspector)
- Chunking: strategy picker, size/overlap sliders, colour-highlighted chunks, semantic similarity curve.
- Embeddings: 2D meaning map + vector bars; type any text to see where it lands.
- Retriever: top-k slider, similarity ranking with lines from query to neighbours.
- Reranker: before/after ranking with movement arrows and scores.
- Query rewriting / memory: shows history + raw vs condensed query.
- HyDE: question vs hypothetical answer, both on the map, showing which lands nearer the answer chunk.
- Prompt assembly: stacked prompt sections (system / memory / context / message).
- LLM: answer with clickable citations.

### M5 — A/B compare
- Two configs side by side, same question; diff retrieved chunks + answers.

### M6 — Presenter mode & polish
- Step-through mode (◀ ▶) highlighting one stage at a time, large type.
- Guided "why this component?" presets, responsive layout, README.

## Working agreements
- Commit at the end of each milestone (or meaningful sub-step).
- Parallel work is handed to Sonnet subagents with narrow scopes; `src/sim/types.ts` is the contract between engine and UI.
