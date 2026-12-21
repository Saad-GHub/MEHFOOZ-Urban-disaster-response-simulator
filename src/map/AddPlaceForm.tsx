// Small form for a new place in the graph editor.
import { useState } from 'react'
import { kindNames } from '../components/icons'
import type { LocationKind } from '../engine/types'

export default function AddPlaceForm({ at, onAdd, onClose }: {
  at: [number, number]; onAdd: (name: string, kind: LocationKind) => void; onClose: () => void
}) {
  const [name, setName] = useState('')
  const [kind, setKind] = useState<LocationKind>('area')

  function submit(event: React.FormEvent) {
    event.preventDefault()
    if (name.trim()) onAdd(name.trim(), kind)
  }

  return (
    <div className="mini-dialog" role="dialog" aria-label="Add a new place">
      <form onSubmit={submit}>
        <h3>Add a new place</h3>
        <p className="muted">At {at[1].toFixed(4)}, {at[0].toFixed(4)}. It becomes a new vertex in the C++ graph.</p>
        <label className="field">Name
          <input autoFocus maxLength={40} value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <label className="field">Kind
          <select value={kind} onChange={(event) => setKind(event.target.value as LocationKind)}>
            {(Object.keys(kindNames) as LocationKind[]).map((item) => <option key={item} value={item}>{kindNames[item]}</option>)}
          </select>
        </label>
        <div className="form-actions">
          <button type="button" className="button" onClick={onClose}>Cancel</button>
          <button className="button primary" disabled={!name.trim()}>Add place</button>
        </div>
      </form>
    </div>
  )
}
