// Views for the indexing side: docs, chunking, embedding, index.
import type { ViewRegistry } from '.'
import { ChunkingView } from './data/ChunkingView'
import { DocsView } from './data/DocsView'
import { EmbeddingView } from './data/EmbeddingView'
import { IndexView } from './data/IndexView'

export const DATA_VIEWS: ViewRegistry = { docs: DocsView, chunking: ChunkingView, embedding: EmbeddingView, index: IndexView }
