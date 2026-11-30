# RAG Explorer

An interactive, fully simulated walkthrough of a retrieval-augmented generation (RAG) chatbot, made for teaching. Switch pipeline components on and off, ask a question, watch the data flow through the pipeline, and open any component to see what it did and to experiment with it.

Nothing is real: there are no API calls, model downloads or backend. Embeddings, retrieval, reranking and the "LLM" are small deterministic simulations, so every effect is reproducible and explainable.

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # simulation tests
npm run build    # static site in dist/
```

## What's inside

- **Flow chart**: indexing (documents → splitter → embedding model → vector index) and querying (message → query rewrite → HyDE → embedding → retriever → reranker → prompt → LLM → response, with memory). Only enabled components are drawn. Switch them on and off with the chips above the chart, or remove one with the ✕ on its box and add it back with the + on the connection where it belongs.
- **Inspector**: shows the selected node's *Explore* view (live input/output plus a playground) next to its *How it works* explanation. *Message* is selected at start; its Explore view is the chat.
- **Example questions**: each one shows off one component and goes wrong without it:

  | Question | Shows |
  |---|---|
  | How many vacation days do I get? | Retriever (switch it off → made-up answer) |
  | And what about part-timers? | Memory + query rewriting |
  | Can I stay home tomorrow? My little one woke up with red spots all over. | HyDE |
  | Is it safe to use the hotel Wi-Fi for work? | Reranker |
  | What do I need to bring on my first day? | Chunking (try fixed-size, 150 chars) |
  | Who is the CEO of Lumora Labs? | Grounding: "I don't know" vs. hallucination |

- **Setups & scoreboard**: one-click setups (LLM only, naive RAG, tiny chunks, whole documents, top-8, semantic chunking, rewrite + rerank, advanced RAG). The scoreboard runs every setup on every example question and shows accuracy next to context precision, context size and LLM calls.
- **A/B compare**: one question through two configurations, side by side.
- **Step-by-Step**: a sent question waits at the Message node; step through the pipeline with ◀ ▶ or the arrow keys, with narration and larger type.

## How the simulation works

- **Corpus**: an invented company handbook (`src/sim/corpus.ts`), so the "LLM" can't know it.
- **Embeddings**: 10 named "meaning" dimensions filled from keyword lists (`src/sim/dimensions.ts`). They are crude on purpose, so you can see *why* a text lands where it does.
- **Retriever**: cosine similarity on those vectors (bi-encoder). **Reranker**: IDF-weighted word overlap between question and chunk, blended with topic similarity (a simulated cross-encoder).
- **LLM steps**: scripted for the example questions, template-based for free text. The final answer is built only from the chunks that reached the prompt.
