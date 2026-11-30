import { useState } from 'react'
import { CORPUS } from '../../../../sim/corpus'
import './data.css'

export function DocsView() {
  const [id, setId] = useState(CORPUS[0].id)
  const doc = CORPUS.find((d) => d.id === id) ?? CORPUS[0]
  return (
    <div className="dv">
      <div className="dv-note">
        This invented company handbook is exactly what the LLM <b>cannot know on its own</b>. Every number in it (28 vacation days, 15 child care days…) was made up,
        so a correct answer can only come from retrieving the right passage.
      </div>
      <div className="dv-tabs">
        {CORPUS.map((d) => (
          <button key={d.id} className={'btn' + (d.id === id ? ' active' : '')} onClick={() => setId(d.id)}>
            {d.title}
          </button>
        ))}
      </div>
      <div className="card dv-pad">
        <p className="muted" style={{ margin: '0 0 8px' }}>{doc.text.length} characters, about {doc.text.split(/\s+/).length} words</p>
        <div className="dv-text">{doc.text}</div>
      </div>
    </div>
  )
}
