import { findSetup, SETUPS } from '../../sim/setups'
import type { PipelineConfig } from '../../sim/types'
import './setups.css'

interface Props {
  config: PipelineConfig
  onApply: (config: PipelineConfig) => void
  /** Show the selected setup's one-line description next to the picker. */
  showDescription?: boolean
}

/** Dropdown of named setups; shows "Custom" once the user changes anything by hand. */
export function SetupPicker({ config, onApply, showDescription }: Props) {
  const current = findSetup(config)
  return (
    <span className="setup-picker">
      <label>
        <span className="section-title">Setup</span>
        <select
          value={current?.id ?? 'custom'}
          onChange={(e) => {
            const s = SETUPS.find((x) => x.id === e.target.value)
            if (s) onApply(s.config)
          }}
        >
          {!current && <option value="custom">Custom</option>}
          {SETUPS.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      {showDescription && <span className="setup-desc muted">{current ? current.description : 'Your own combination of settings.'}</span>}
    </span>
  )
}
