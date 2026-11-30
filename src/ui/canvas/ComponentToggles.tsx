import type { PipelineConfig, ToggleableId } from '../../sim/types'

const TOGGLES: { id: ToggleableId; label: string; needsRetriever?: boolean }[] = [
  { id: 'memory', label: 'Memory' },
  { id: 'rewrite', label: 'Query rewrite', needsRetriever: true },
  { id: 'hyde', label: 'HyDE', needsRetriever: true },
  { id: 'retriever', label: 'Retriever' },
  { id: 'reranker', label: 'Reranker', needsRetriever: true },
]

interface Props {
  enabled: PipelineConfig['enabled']
  onToggle: (id: ToggleableId) => void
}

/** Compact on/off chips for the optional pipeline components. */
export function ComponentToggles({ enabled, onToggle }: Props) {
  return (
    <div className="chip-toggles" role="group" aria-label="Pipeline components">
      {TOGGLES.map((t) => {
        const blocked = t.needsRetriever && !enabled.retriever
        return (
          <button
            key={t.id}
            className={'chip-toggle' + (enabled[t.id] ? ' on' : '')}
            onClick={() => onToggle(t.id)}
            aria-pressed={enabled[t.id]}
            disabled={blocked}
            title={blocked ? 'Needs the retriever' : enabled[t.id] ? `Turn ${t.label} off` : `Turn ${t.label} on`}
          >
            {t.label}
          </button>
        )
      })}
    </div>
  )
}
