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
      'The same model must embed both the chunks and the queries, otherwise the vectors are not comparable. That is why the two Embedding tiles on the canvas are tied together with a dotted "same model" link.',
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
      'A cross-encoder is a model of its own, not an embedding model: it produces no vectors, only one relevance score per (question, chunk) pair. Nothing can be computed ahead of time, so it is more accurate than a bi-encoder but much slower and only runs on a short candidate list. Real examples are Cohere Rerank or BGE rerankers.',
      'Here, the cross-encoder is simulated by scoring the question and each chunk together: shared words plus how well their topics match.',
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
  testset: {
    title: 'Test set',
    tagline: 'Questions with hand-written "ground truth" answers.',
    what: [
      'Before you can measure a RAG system you need an answer key: a list of realistic questions, each with the ideal answer a human expert would give (the ground truth). In Python this is often just a list of dicts with "question" and "ground_truth".',
      'Here the test set is the six example questions. Each one targets a different weak spot (follow-ups, unusual wording, ranking, chunk boundaries), and one is deliberately out of domain: the handbook does not say who the CEO is, so the correct answer is "I don\'t know".',
      'Each test question is sent through the pipeline exactly like a user message (the dashed arrow to Message). The answer and the retrieved chunks are collected for grading.',
    ],
    why: 'A few trial chats tell you how the bot feels, not how good it is. A fixed test set lets you compare setups fairly and spot regressions when you change chunking, models or prompts.',
    tradeoffs: [
      'Writing good ground truths takes domain knowledge and time, but it is the part that makes the scores mean something.',
      'Too few questions and one lucky answer moves the average a lot; too many and every run costs real API money.',
      'Include questions the documents cannot answer. They test whether the bot admits ignorance instead of hallucinating.',
    ],
    analogy: 'An exam with a marking scheme. The same exam for every candidate makes the results comparable.',
    tryIt: [
      'Click a question in the Explore panel to send it through the pipeline and watch the evaluation lane grade it.',
      'Switch to the "LLM only" setup and run the CEO question: the answer gets made up and AnswerCorrectness collapses.',
    ],
  },
  dataset: {
    title: 'Q&A dataset',
    tagline: 'One row per question: question, answer, contexts, ground truth.',
    what: [
      'Ragas grades rows with four columns. The question and ground truth come from the test set. The answer and contexts come from running the question through your pipeline: the answer is the LLM\'s response, the contexts are the text of the chunks that reached the prompt (source_nodes in LlamaIndex).',
      'In the notebook this is built by generate_qa_dataset() and turned into a Hugging Face Dataset with Dataset.from_dict().',
    ],
    why: 'Collecting the contexts as well as the answer is what lets Ragas tell retrieval problems apart from generation problems.',
    tradeoffs: [
      'The row is a snapshot of one run. Change the pipeline and you must regenerate it.',
      'Free-text questions have no ground truth, so only Faithfulness can be computed for them.',
    ],
    tryIt: [
      'Switch the Retriever off and look at the contexts column: it is empty, and every retrieval metric drops to 0.',
      'Ask a question of your own and see the ground truth column stay empty.',
    ],
  },
  judge: {
    title: 'Judge LLM',
    tagline: 'A second LLM that grades the answers ("LLM-as-a-judge").',
    what: [
      'Ragas metrics are computed by asking an LLM small, focused questions: "List the claims in this answer", "Can this claim be inferred from the context?", "Was this chunk useful to arrive at the ground truth?". The yes/no verdicts are then turned into scores with simple formulas.',
      'AnswerCorrectness also uses an embedding model (the hexagon below the judge) to measure how similar the answer and the ground truth are in meaning.',
      'In this app the judge is simulated: it decides by checking whether a chunk contains the evidence for each fact. Open the metric nodes to read every verdict.',
    ],
    why: 'Comparing free text with the ground truth by exact string match would fail on every rephrasing. An LLM can judge meaning, so evaluation scales to hundreds of questions without humans grading each answer.',
    tradeoffs: [
      'The judge can be wrong too. Spot-check its verdicts, especially when scores look surprising.',
      'A model grading its own answers tends to miss its own blind spots and score itself higher. Prefer a different, stronger model as the judge.',
      'Every metric is several LLM calls per question, so evaluation costs money and can hit API rate limits. Evaluating row by row with a pause helps.',
      'Scores vary a little between runs because the judge is an LLM. Compare averages over several questions, not single numbers.',
    ],
    analogy: 'A teacher marking an exam against the marking scheme: careful, but not infallible.',
    tryIt: ['Open each metric node to see which of the four columns it reads and what the judge decided.'],
  },
  'judge-embedding': {
    title: 'Judge embedding model',
    tagline: 'Turns the answer and the ground truth into vectors so their meaning can be compared.',
    what: [
      'Ragas\' evaluate() takes two models: an LLM for the judge and an embedding model. The embedding model embeds the answer and the ground truth, and the cosine similarity of the two vectors is the "semantic similarity" part of AnswerCorrectness (25 % of the score).',
      'It is used by AnswerCorrectness only (and by AnswerRelevancy, which this app does not show). Faithfulness, ContextPrecision and ContextRecall come from the judge LLM alone.',
      'It belongs to the evaluator, not to the pipeline. It is often the same model as the retrieval embedder, but it does not have to be: switching the pipeline\'s Embedding off does not change it. In this app it reuses the toy model so you can read its dimensions.',
    ],
    why: 'Counting matching statements is strict: a correct answer phrased differently can lose points. The similarity part gives some credit for being close in meaning, which smooths out the judge\'s yes/no verdicts.',
    tradeoffs: [
      'Similarity rewards answers that sound like the ground truth, even when a number or detail is wrong. That is why it only gets 25 % of the weight.',
      'Similarity depends on the embedding model\'s vocabulary: a correct "I don\'t know" shares no topic words with anything, so it gets 0 similarity and caps AnswerCorrectness at 0.75.',
      'Keep the evaluation embedding model fixed across experiments, or the scores are not comparable.',
    ],
    analogy: 'A second marker who only checks whether the answer is about the right thing, not whether every detail is right.',
    tryIt: [
      'Ask "And what about part-timers?" with Query rewrite off: no statement matches (F1 0), yet the answer is about leave, so similarity still gives 0.38.',
      'Ask the CEO question: the answer is right (F1 1.00) but similarity is 0, so AnswerCorrectness stops at 0.75.',
      'Compare two texts yourself in the Explore panel of the pipeline\'s Embedding node.',
    ],
  },
  faithfulness: {
    title: 'Faithfulness',
    tagline: 'Is every claim in the answer backed by the retrieved context?',
    what: [
      'The judge splits the answer into individual claims and checks each one against the contexts. Faithfulness = supported claims ÷ all claims.',
      'It reads only the answer and the contexts, not the ground truth. It measures hallucination, not correctness: an answer can be perfectly faithful to a wrong chunk.',
    ],
    why: 'A low score means the LLM adds things that are not in your documents, which is exactly what RAG is supposed to prevent.',
    tradeoffs: [
      'Faithful is not the same as correct. Check AnswerCorrectness alongside it.',
      'An answer that says "I don\'t know" makes no claims, so Faithfulness has nothing to check (no score).',
      'Fix low Faithfulness on the generation side: stricter system prompt, a model that follows instructions better.',
    ],
    tryIt: [
      'Switch the Retriever off and ask "How many vacation days do I get?". Every claim is made up: 0.',
      'Ask the sick-child question with HyDE off: Faithfulness is 1.00 although the answer is wrong. The LLM faithfully repeated a remote-work chunk.',
    ],
  },
  'answer-correctness': {
    title: 'AnswerCorrectness',
    tagline: 'How well does the answer match the ground truth?',
    what: [
      'The judge sorts statements into true positives (in both answer and ground truth), false positives (only in the answer) and false negatives (only in the ground truth), and computes an F1 score from them.',
      'This is blended with the semantic similarity of the answer and the ground truth embeddings: 75 % F1 + 25 % similarity (Ragas\' default weights).',
    ],
    why: 'This is the end-to-end number users care about: did they get the right answer? When it drops, the retrieval metrics and Faithfulness tell you where to look.',
    tradeoffs: [
      'Only as good as your ground truth. A vague or incomplete reference answer makes the score unreliable.',
      'The similarity part rewards answers that sound like the ground truth, even when a detail is wrong.',
    ],
    tryIt: [
      'Ask "What do I need to bring on my first day?" with tiny fixed-size chunks: missing list items become false negatives.',
      'Ask the CEO question: "I don\'t know" matches the ground truth and scores well.',
    ],
  },
  'context-precision': {
    title: 'ContextPrecision',
    tagline: 'Are the useful chunks ranked at the top?',
    what: [
      'For every retrieved chunk the judge decides whether it is useful for arriving at the ground truth. Precision@k is the share of useful chunks among the first k. ContextPrecision averages precision@k over the ranks that hold a useful chunk.',
      'So it is high when useful chunks come first and noise comes last, and low when the right chunk is buried below irrelevant ones.',
    ],
    why: 'It measures the signal-to-noise ratio of retrieval. Noise in the prompt costs tokens and distracts the LLM.',
    tradeoffs: [
      'It judges whole chunks: a huge chunk with one relevant sentence still counts as fully useful. Look at the context size too.',
      'Raising top-k usually lowers precision while raising recall.',
      'Rerankers exist to improve exactly this number.',
    ],
    tryIt: [
      'Pick the "Naive, top-8" setup and ask the part-timer question: the right chunk is there, but behind noise.',
      'Add the Reranker and ask "Is it safe to use the hotel Wi-Fi for work?": the security chunk moves to the top.',
    ],
  },
  'context-recall': {
    title: 'ContextRecall',
    tagline: 'Did retrieval find everything the answer needs?',
    what: [
      'The judge splits the ground truth into statements and checks, for each one, whether it can be found in the retrieved contexts. ContextRecall = found statements ÷ all ground-truth statements.',
      'It needs the ground truth, because only that says what should have been found.',
    ],
    why: 'If the facts never reach the prompt, no LLM can answer correctly. Low recall points at chunking, embeddings, the query or top-k, not at the LLM.',
    tradeoffs: [
      'A big top-k or whole documents raise recall cheaply, but cost context and precision.',
      'Chunk boundaries matter: an answer split across chunks may only be half recalled.',
    ],
    tryIt: [
      'Ask "And what about part-timers?" with and without Query rewrite.',
      'Run the chunking experiment in the Scorecard and compare recall for 120-character and 500-character chunks.',
    ],
  },
  scorecard: {
    title: 'Scorecard',
    tagline: 'All four metrics, per question and averaged over the test set.',
    what: [
      'The scorecard collects the four scores for the current question, and runs the whole test set to show the average of each metric, like the summary CSV in the notebook. Questions where a metric cannot be computed are left out of its average.',
      'The chunking experiment re-runs the test set for several chunk sizes and overlaps (CHUNKING_STRATEGY_CONFIGS in the notebook) so you can pick the best one with data instead of guessing.',
    ],
    why: 'Together the metrics locate problems. Low ContextRecall or ContextPrecision means fix retrieval; low Faithfulness means fix generation; low AnswerCorrectness with good retrieval means check the prompt or the LLM.',
    tradeoffs: [
      'Averages hide failures. Always read the per-question rows too.',
      'Real Ragas scores are noisy; a difference of a few hundredths is not meaningful with six questions.',
      'Cost matters too: compare context size alongside the scores.',
    ],
    tryIt: [
      'Switch setups in the toolbar and watch the test-set averages change.',
      'Apply the chunking configuration with the best recall to the pipeline.',
    ],
  },
}
