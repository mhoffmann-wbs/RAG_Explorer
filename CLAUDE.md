# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

**RAG Explorer**: an interactive teaching app that shows how a RAG chatbot works. Users switch pipeline components on and off, send a question through, watch the data flow, and open any component to read about it and experiment with it. Nothing is real. Every component is simulated in the browser: no API calls, no model downloads, no backend.

`RAG.pdf` is the source lecture deck (WBS Coding School). It is the content reference for *what* to explain: the prompt anatomy (system / memory / context / message), indexing (docs → chunks → embeddings), condensed querying, bi-encoder retrieval vs. cross-encoder reranking, and HyDE. It is **not** the visual reference. The app uses its own neutral, brand-free design with light and dark mode, so don't copy the WBS logo or the slide colours.

Audience: bootcamp students doing self-study **and** instructors presenting live. Every component therefore needs (a) explanation text that stands on its own and (b) a step-through mode ("Step-by-Step") with large, readable visuals. UI and content are in English only.

## Stack & commands

Vite + React + TypeScript, Vitest for tests, oxlint (the current Vite template's linter).

- `npm run dev`: dev server
- `npm run build`: typecheck + static build to `dist/`
- `npm run lint` (oxlint) / `npm run typecheck` (`tsc -b`)
- `npm test`: Vitest; one file: `npx vitest run src/sim/chunking.test.ts`; one test: `npx vitest run -t "needs the reranker"`

Tests cover the simulation logic in `src/sim/` only (chunkers, similarity, reranker scoring, pipeline runner). The plan has no UI or E2E tests.

## Architecture

Keep the **simulation engine** strictly separate from the **UI**:

- `src/sim/`: pure, deterministic TypeScript with no React imports.
  - **Corpus**: a fictional company handbook (HR / leave, expenses, IT & security, remote work, onboarding, benefits). It is invented on purpose, so the "LLM" can't plausibly know it and RAG visibly matters.
  - **Chunkers**: fixed-size + overlap, sentence/paragraph, recursive, and semantic (split where the similarity between adjacent sentences drops; expose that similarity curve for plotting).
  - **Toy embeddings**: vectors over a small set of *named* dimensions (e.g. leave, money, IT, remote, …) computed from keyword lexicons. They are shown both as bar charts and as points on a deterministic 2D "meaning map" (a fixed projection, so the layout doesn't jump between runs). Cosine similarity and top-k retrieval are real computations over these vectors.
  - **Reranker**: a simulated cross-encoder that scores (query, chunk) pairs jointly and can reorder the retriever's top-k.
  - **LLM-ish steps** (query rewriting / condensing with memory, HyDE hypothetical answer, final answer): scripted outputs for each preset question, with a template fallback for free-text questions. The final answer must be **derived from whichever chunks actually reached the prompt context**, with citations to those chunk ids, so switching components visibly changes the answer, including wrong or "I don't know" answers when retrieval misses.
  - **Pipeline runner**: `PipelineConfig` (which components are on, plus their parameters) + question + chat memory → a `Trace` holding one record per stage (input, output, intermediate data for visualisation). The UI renders traces; it never re-implements stage logic.
- `src/content/`: explanation text per component (what it does, why it exists, trade-offs), kept apart from the components that render it.
- `src/ui/`: the pipeline canvas (flow chart with animated data flow; only enabled components are drawn: `buildLayout()` in `src/ui/canvas/layout.ts` places them and derives the playback steps, so hidden stages are skipped in animation and Step-by-Step mode. The query lane is on top; the indexing lane sits below it and is only drawn while the retriever is on; it also places a "+" adder on the connection where each switched-off component would slot in, and optional nodes carry a small ✕ to remove them), the inspector panel (playground and explanation for the selected node side by side; the chat box is the playground of the *Message* node, which is selected by default), and **A/B compare mode**, which runs the same question through two configs and diffs the retrieved chunks and answers.

### Components in scope

Memory / chat history, query rewriting (condensed query), HyDE, chunking, embedding model, index + retriever, reranker, prompt assembly (system / memory / context / message), and the LLM answer with citations. Hybrid / BM25 search and metadata filters / guardrails were deliberately left out.

### Preset questions are the teaching backbone

Write each preset question so it showcases one component, i.e. it gives a visibly worse result when that component is off. For example:
- a follow-up ("what about part-timers?") that only works with memory + rewriting;
- a question whose wording doesn't resemble its answer, fixed by HyDE;
- one where the right chunk is retrieved but ranked low, fixed by reranking;
- one where the chunk size or strategy decides whether the answer gets split across chunks.

When you change the corpus, the lexicons or the scripted outputs, check that each preset still demonstrates its effect, and add a Vitest case asserting the on/off difference.

The same goes for the named setups in `src/sim/setups.ts`: `src/sim/evaluate.test.ts` asserts the scoreboard's story (LLM only < naive < rewrite+rerank < advanced; brute-force setups score well here but cost far more context and have lower precision). Keep it passing when tuning anything.

### Evaluation lane (Ragas)

The **Evaluation** toggle in the top bar adds a third canvas lane (`evalLane()` in `layout.ts`): test set → Q&A dataset (question, answer, contexts, ground truth) → judge LLM (plus the judge's embedding model, which feeds only answer correctness's semantic similarity) → four metric bars (faithfulness, answer correctness, context precision, context recall) → scorecard. It mirrors the student notebooks `4_evaluation.ipynb` / `5_chunking_strategy.ipynb`. The judge is simulated in `src/sim/ragas.ts` with Ragas' real formulas; its verdicts come from the presets' `evidence` strings. Ground truths are derived from each preset's facts (or `groundTruth` for out-of-domain questions). `src/sim/ragas.test.ts` asserts each preset's metric effect (e.g. sick-child without HyDE is faithful but incorrect) and the chunking-experiment story; keep it passing too.
