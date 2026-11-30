// Explanation texts for every selectable canvas node. Kept separate from the UI that renders them.
import type { NodeId } from '../ui/state'

export interface ComponentContent {
  title: string
  /** One sentence: what this component does. */
  tagline: string
  /** 1–3 short paragraphs: how it works. */
  what: string[]
  /** Why a RAG system needs it / what goes wrong without it. */
  why: string
  /** Trade-offs or knobs worth knowing. */
  tradeoffs: string[]
  /** Optional everyday analogy. */
  analogy?: string
  /** Concrete things to try in this app. */
  tryIt: string[]
}

export const CONTENT: Record<NodeId, ComponentContent> = {
  docs: {
    title: 'Documents',
    tagline: 'The knowledge the chatbot is allowed to use.',
    what: [
      "A RAG system answers from your own documents: PDFs, wiki pages, tickets, web pages. Here that is a small, invented company handbook (leave, expenses, IT, remote work, onboarding, benefits). It is made up on purpose, so the LLM cannot know it from training.",
      "Before anything else, a loader turns each source into plain text plus metadata such as title and source. Real pipelines spend a lot of effort here: PDFs, tables and scanned pages often come out messy.",
    ],
    why: "An LLM only knows what was in its training data. Private, new or company-specific facts are missing, and it will often guess instead of admitting that. Documents are the ground truth the answer is checked against.",
    tradeoffs: [
      'Quality in, quality out: outdated, contradictory or badly extracted documents lead to wrong answers, however good the rest is.',
      'The more documents you index, the more chances for near-duplicates and distractors to compete in retrieval.',
      'Documents must be re-indexed when they change, otherwise the bot quotes old policy.',
    ],
    analogy: 'The books on the shelf of a library. The librarian can only help with what is on the shelves.',
    tryIt: [
      'Ask "Who is the CEO of Lumora Labs?". The handbook does not say, so a grounded answer is "I don\'t know".',
      'Switch the Retriever off and ask "How many vacation days do I get?". Without the documents, the LLM answers with a plausible but wrong generic number.',
    ],
  },
  chunking: {
    title: 'Splitter (chunking)',
    tagline: 'Cuts documents into small, searchable pieces.',
    what: [
      'Documents are too long to embed or paste into a prompt whole, so a splitter cuts them into chunks. This app offers four strategies: fixed-size (with overlap), sentence/paragraph, recursive and semantic.',
      'Recursive splitting, like LangChain\'s RecursiveCharacterTextSplitter, tries paragraph breaks first, then lines, then sentences, then words, until chunks fit the size limit. Semantic splitting cuts where the similarity between neighbouring sentences drops.',
      'Overlap repeats the end of one chunk at the start of the next, so a sentence on the boundary is not lost.',
    ],
    why: 'Without chunking you would embed a whole document as one vector (too vague to match a specific question) or stuff everything into the prompt (too expensive and noisy). Badly placed cuts are just as harmful: an answer split across two chunks may only be half retrieved.',
    tradeoffs: [
      'Small chunks are precise but lose context; large chunks keep context but blur many topics into one vector.',
      'Overlap protects boundaries but creates duplicates and a bigger index.',
      'Fixed-size is simple and fast but ignores structure; recursive and semantic respect it at some extra cost.',
      'There is no universally best size. It depends on your documents and questions, so test it.',
    ],
    analogy: 'Cutting a textbook into index cards. Too small and a card makes no sense alone; too big and you cannot find the right one.',
    tryIt: [
      'Select the Splitter, open the Explore tab, pick fixed-size with a size around 150 and press "Apply to pipeline". Then ask "What do I need to bring on my first day?" and watch the list get cut apart and the answer become incomplete.',
      'Switch back to recursive and compare: the list stays in one chunk.',
      'Raise the overlap slider with fixed-size chunks and see how cut sentences reappear in the next chunk.',
    ],
  },
  embedding: {
    title: 'Embedding model',
    tagline: 'Turns text into a vector: a point in "meaning space".',
    what: [
      'An embedding model maps text to a list of numbers, so that texts with similar meaning end up close together. Real models (OpenAI embeddings, sentence-transformers, ...) output hundreds or thousands of dimensions that nobody can name.',
      'This app fakes it with 10 named dimensions (such as leave, money, IT, remote), filled from keyword lists. That is far cruder than a real model, but you can see why a text lands where it does. Closeness is measured with cosine similarity, the angle between two vectors.',
    ],
    why: 'Computers cannot compare "meaning" directly, and keyword search misses synonyms ("car" vs. "automobile"). Embeddings let you search by meaning, using plain maths.',
    tradeoffs: [
      'The same model must embed both the chunks and the queries, otherwise the vectors are not comparable.',
      'Bigger models are usually more accurate but slower and costlier; changing the model means re-embedding everything.',
      'Embeddings capture topic well but can miss exact details such as names, numbers or negation.',
    ],
    analogy: 'Pinning every text on a map where similar topics sit close together. A question is pinned too, and you look at its neighbours.',
    tryIt: [
      'Open the Embedding view and use the "type any text" box. Try "holiday" and "vacation" and compare their bars.',
      'Type a sentence with no known keywords and see a near-empty vector. The toy model knows only its small lexicon.',
      'Ask "Can I stay home tomorrow? My little one woke up with red spots all over." and look at where the question lands on the map.',
    ],
  },
  index: {
    title: 'Vector index',
    tagline: 'Stores every chunk vector so it can be searched quickly.',
    what: [
      'The index stores each chunk next to its vector. Indexing happens once, ahead of time: documents are split, embedded and stored. At question time only the question needs embedding.',
      'Real systems use vector stores such as FAISS, Chroma, pgvector or Pinecone. They often use approximate nearest-neighbour search (for example HNSW graphs) to stay fast with millions of vectors. This app simply compares against every chunk.',
    ],
    why: 'Re-embedding the whole corpus for each question would be far too slow. The index does that work once and makes lookup cheap.',
    tradeoffs: [
      'Approximate search is much faster but may occasionally miss the true nearest neighbour.',
      'Any change to chunking or the embedding model means rebuilding the index.',
      'Metadata (source, date, permissions) stored alongside vectors enables filtering, but this app leaves that out.',
    ],
    analogy: 'The card catalogue of a library, built once so nobody has to walk through every shelf.',
    tryIt: [
      'In the Splitter\'s Explore tab, change the chunk size and press "Apply to pipeline". The index is rebuilt from the new chunks.',
      'Compare the number of chunks with small and large sizes. More chunks mean a bigger index.',
    ],
  },
  message: {
    title: 'Message',
    tagline: 'What the user typed.',
    what: [
      'The message is the raw question. It enters the pipeline at three places: it may be rewritten, it is embedded to search, and it goes into the final prompt unchanged.',
      'Real users write short, vague or chatty questions, often with context only they know. That is the main difficulty the other components try to solve.',
    ],
    why: 'Everything downstream depends on it. A question that is vague, uses everyday words, or only makes sense in the conversation can fail retrieval even when the answer exists.',
    tradeoffs: [
      'Passing the question through unchanged is cheap and predictable; rewriting or HyDE help but add LLM calls.',
      'The original wording still goes into the prompt, so the LLM answers what the user actually asked.',
    ],
    tryIt: [
      'Ask "And what about part-timers?" and then "How many vacation days do I get?". Compare how well each stands on its own.',
      'Type your own question and follow it through the stages.',
    ],
  },
  memory: {
    title: 'Memory',
    tagline: 'The chat history so far.',
    what: [
      'LLMs are stateless: each call starts from zero. The app has to resend earlier turns in the prompt if it wants a conversation. This is memory.',
      'The simplest version keeps the last N messages. Others summarise older turns or store them in a database. Here, memory is the list of previous questions and answers, which is shown in the prompt and passed to query rewriting.',
    ],
    why: 'Without memory, a follow-up such as "And what about part-timers?" is meaningless: the LLM does not know what "and" refers to.',
    tradeoffs: [
      'Each remembered turn uses prompt tokens, which cost money and take up room in the context window.',
      'Old, off-topic turns can confuse the model or the rewriter.',
      'Memory alone helps the LLM, but not the retriever, which still searches with the raw question. That needs query rewriting.',
    ],
    analogy: 'A colleague who remembers what you asked five minutes ago, instead of meeting you fresh each time.',
    tryIt: [
      'Ask "And what about part-timers?" with Memory on, then remove it with the ✕ on its box in the flow chart. The bot no longer knows what you mean.',
      'Turn Memory on and Query rewrite off, then ask it again. The LLM understands the question, but retrieval may still miss.',
    ],
  },
  rewrite: {
    title: 'Query rewriting',
    tagline: 'Turns a follow-up into a standalone question.',
    what: [
      'An LLM reads the chat history and the new message and writes one self-contained question: "And what about part-timers?" becomes "How many vacation days do part-time employees get?". The retriever then searches with that.',
      'Frameworks call this a condense-question step, for example the "condense question" chat engine in LlamaIndex. In this app the output is scripted for the preset questions and a simple template for free text.',
    ],
    why: 'The retriever has no memory. Embedding "And what about part-timers?" alone only matches generic working-time chunks, not the vacation policy.',
    tradeoffs: [
      'It adds one extra LLM call, so more latency and cost for every message.',
      'A bad rewrite changes the question and sends retrieval in the wrong direction.',
      'It does nothing for the first question of a chat, or for questions that already stand alone.',
    ],
    analogy: 'A colleague who repeats the full question before looking things up: "You are asking about vacation for part-time staff, right?"',
    tryIt: [
      'Ask "And what about part-timers?" with Query rewrite off, then on. Watch the retrieved chunks change.',
      'Open the rewrite node and compare the original with the rewritten question.',
      'Turn Memory off while Query rewrite is on. With no history there is nothing to condense.',
    ],
  },
  hyde: {
    title: 'HyDE',
    tagline: 'Searches with a hypothetical answer instead of the question.',
    what: [
      'HyDE (Hypothetical Document Embeddings, Gao et al., 2022) asks an LLM to write a fake answer first, even if it has to guess. That fake answer is embedded and used for the search instead of the question.',
      'The idea: an answer looks more like a document chunk than a question does. The guessed facts may be wrong, but its wording and topic usually land near the right chunk. Only its embedding is used; it is never shown as an answer.',
    ],
    why: 'Users describe problems in everyday words ("my little one woke up with red spots") while documents use policy language ("child care days"). The question and the answer end up far apart in embedding space.',
    tradeoffs: [
      'It costs an extra LLM call before retrieval, which adds latency.',
      'If the model hallucinates in the wrong direction, retrieval is pulled off course.',
      'It helps most with vague or lay-language questions and less with precise keyword lookups.',
    ],
    analogy: 'Searching a cookbook by describing what the finished dish looks like, not by what you want to cook.',
    tryIt: [
      'Ask "Can I stay home tomorrow? My little one woke up with red spots all over." with HyDE off. Retrieval lands on remote-work chunks.',
      'Switch HyDE on and ask again. Compare where the fake answer lands on the Embedding map.',
      'Ask "How many vacation days do I get?" with HyDE on. When the question is already clear, it changes little.',
    ],
  },
  retriever: {
    title: 'Retriever',
    tagline: 'Finds the chunks whose vectors are closest to the query vector.',
    what: [
      'The retriever embeds the search text, compares it to every chunk vector with cosine similarity and returns the top-k best matches. Because query and chunks are embedded separately, this is a bi-encoder setup: fast, since chunk vectors are precomputed.',
      'In this app, k also decides the context size: the chunks that reach the prompt are exactly these k (or, with the reranker, the best k of its candidates).',
    ],
    why: 'Without retrieval the LLM answers from general knowledge only. With it, the answer can be grounded in the right passages from your documents.',
    tradeoffs: [
      'k too low: the right chunk may be missed or an answer only partly covered.',
      'k too high: more noise, more tokens and cost, and distractor chunks can mislead the LLM.',
      'It matches topic well but can rank an exact-match chunk too low, which is what a reranker fixes.',
    ],
    analogy: 'Quickly pulling the books that look most relevant from the shelf, judging by title only.',
    tryIt: [
      'Ask "How many vacation days do I get?" with the Retriever on, then remove it with the ✕ on its box in the flow chart. Compare the grounded answer with the confident but wrong one.',
      'Open the Retriever and move the top-k slider from 1 to 6 while asking "What do I need to bring on my first day?". See which chunks enter the context.',
      'Ask "Is it safe to use the hotel Wi-Fi for work?" with top-k 3 and note that the security chunk is missing.',
    ],
  },
  reranker: {
    title: 'Reranker',
    tagline: 'Re-scores the retrieved chunks by reading them together with the question.',
    what: [
      'The retriever fetches a wider set of candidates cheaply; the reranker then reorders them and keeps the best k. A cross-encoder reads the question and each chunk together in one pass, so it can notice exact matches and details that a separate embedding blurs.',
      'That is more accurate than a bi-encoder but much slower, so it only runs on a short candidate list. Real examples are Cohere Rerank or BGE rerankers. Here, the cross-encoder is simulated with word overlap blended with topic similarity.',
    ],
    why: 'The right chunk is often retrieved, just not ranked high enough to make the top k. Without reranking it never reaches the prompt.',
    tradeoffs: [
      'Extra latency and cost, which grow with the number of candidates.',
      'Too few candidates: the right chunk may not be in the list at all. Too many: slower with little extra gain.',
      'It can only reorder what the retriever found; it cannot recover chunks that were never fetched.',
    ],
    analogy: 'Skimming titles to pick 10 books, then actually reading the first page of each to choose the best three.',
    tryIt: [
      'Ask "Is it safe to use the hotel Wi-Fi for work?" with the Reranker off, then on. The security chunk moves to the top.',
      'Lower the candidates slider in the Reranker until the right chunk drops out of the list and the improvement disappears.',
      'Use A/B compare mode in the top bar to run the same question with and without the reranker.',
    ],
  },
  prompt: {
    title: 'Prompt assembly',
    tagline: 'Builds the final prompt: system message, memory, context and message.',
    what: [
      'The LLM only sees one block of text. Prompt assembly stacks four parts: a system message with the rules, the chat memory, the retrieved context (each chunk labelled with its id), and finally the user\'s message.',
      'The system message tells the model to answer only from the context, cite chunk ids and say "I don\'t know" when the answer is missing. That instruction is what makes the system grounded.',
    ],
    why: 'Retrieval is useless if the model is not told to use the chunks. Without clear structure and instructions it may ignore the context or invent sources.',
    tradeoffs: [
      'Everything shares the context window: more memory or chunks leave less room, and cost grows with prompt length.',
      'Models can miss details in the middle of a very long context.',
      'Retrieved text is untrusted input. Real systems must guard against instructions hidden in documents (prompt injection).',
    ],
    analogy: 'A briefing sheet handed to a new colleague: your role, what was said so far, the relevant pages and the actual question.',
    tryIt: [
      'Open the Prompt node and read the four sections. Then turn Memory off and see the memory section disappear.',
      'Raise top-k in the Retriever and watch the context section grow.',
    ],
  },
  llm: {
    title: 'LLM',
    tagline: 'Writes the answer from the prompt.',
    what: [
      'The LLM reads the assembled prompt and writes the answer, ideally using only the context and citing chunk ids. It does not search anything itself. It can only use what is in the prompt.',
      'Here the LLM is simulated: preset questions have scripted facts, and each fact appears only if a chunk containing it reached the prompt. Missing chunks give partial answers, wrong ones or "I don\'t know". Real models are less predictable.',
    ],
    why: 'Retrieved chunks are raw text. The LLM turns them into a readable answer, combines facts across chunks and says so when nothing relevant was found.',
    tradeoffs: [
      'Even with context, real LLMs can still hallucinate or ignore instructions. Citations make that easier to check.',
      'Larger models follow instructions better but cost more and respond more slowly.',
      'A confident wrong answer based on a distractor chunk is worse than "I don\'t know".',
    ],
    analogy: 'A writer who has only the pages you hand over and must base the summary on them.',
    tryIt: [
      'Ask "Who is the CEO of Lumora Labs?". With retrieval on, the answer is "I don\'t know". Switch the Retriever off and it invents a name.',
      'Ask "Can I stay home tomorrow? My little one woke up with red spots all over." with HyDE off, and read how a distractor chunk produces a wrong answer.',
    ],
  },
  response: {
    title: 'Response',
    tagline: 'The answer the user sees, with citations.',
    what: [
      'The response is the LLM\'s answer, shown with citations that point to the chunks it was based on. In this app each sentence is marked as supported, wrong, a note from the model or not grounded.',
      'Citations let a user click through to the source and check the claim. They show where the answer came from; they do not prove it is correct.',
    ],
    why: 'Without sources, users must trust the answer blindly. With them, mistakes are visible and trust can be earned.',
    tradeoffs: [
      'Citations can be wrong or point to a chunk that does not really support the claim.',
      'Longer answers with many citations are harder to read.',
      'Real systems often add checks, such as confidence thresholds or a second LLM that verifies the answer.',
    ],
    tryIt: [
      'Ask "What do I need to bring on my first day?" and click the citations to see which chunks each item came from.',
      'Turn on A/B compare mode in the top bar and set one side to a different config to see how the answers and retrieved chunks differ.',
    ],
  },
}
