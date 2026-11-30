// Views for the query side: message, memory, rewrite, hyde, retriever, reranker, prompt, llm, response.
import type { ViewRegistry } from '.'
import { MemoryView, MessageView, ResponseView } from './query/BasicViews'
import { LlmView, PromptView } from './query/PromptLlmViews'
import { HydeView, RewriteView } from './query/RewriteHydeViews'
import { RerankerView } from './query/RerankerView'
import { RetrieverView } from './query/RetrieverView'

export const QUERY_VIEWS: ViewRegistry = {
  message: MessageView,
  memory: MemoryView,
  rewrite: RewriteView,
  hyde: HydeView,
  retriever: RetrieverView,
  reranker: RerankerView,
  prompt: PromptView,
  llm: LlmView,
  response: ResponseView,
}
