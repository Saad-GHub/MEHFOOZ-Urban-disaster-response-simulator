// Form to report or edit an incident.
import { X } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { Incident, State } from '../engine/types'
import type { Simulator } from '../engine/useSimulator'

/** An incident to edit, or the place of a new one. */
export type FormTarget = { incident: Incident } | { location: number }

interface Props {
  target: FormTarget
  state: State
  run: Simulator['run']
  onSaved: (message: string) => void
  onClose: () => void
}

const urgencyNames = ['Low', 'Moderate', 'High', 'Severe', 'Critical']

export default function IncidentForm({ target, state, run, onSaved, onClose }: Props) {
  const editing = 'incident' in target ? target.incident : null
  const nextId = Math.max(0, ...state.incidents.map((incident) => incident.id)) + 1

  const [id, setId] = useState(String(editing?.id ?? nextId))
  const [type, setType] = useState(editing?.type ?? 'Building Fire')
  const [location, setLocation] = useState(editing?.location ?? ('location' in target ? target.location : 0))
  const [urgency, setUrgency] = useState(editing?.urgency ?? 3)
  const [details, setDetails] = useState(editing?.details ?? '')
  const [error, setError] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    dialog.current?.showModal()
  }, [])

  function submit(event: FormEvent) {
    event.preventDefault()
    const time = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
    // The C++ engine checks the fields
    const answer = run(editing ? 'UPDATE' : 'ADD', id.trim(), type, location, urgency, details.trim(), time)
    if (answer.ok) onSaved(answer.message)
    else setError(answer.message)
  }

  return (
    <dialog ref={dialog} className="form-dialog" aria-labelledby="form-title" onClose={onClose}>
      <form onSubmit={submit}>
        <div className="section-title">
          <h2 id="form-title">{editing ? `Edit incident #${editing.id}` : 'Report incident'}</h2>
          <button type="button" className="icon-button" aria-label="Close" onClick={onClose}><X size={18} /></button>
        </div>

        <div className="form-row">
          <label className="field">
            Incident ID
            <input
              value={id}
              inputMode="numeric"
              disabled={editing !== null}
              onChange={(event) => setId(event.target.value)}
            />
          </label>
          <label className="field">
            Type
            <select value={type} onChange={(event) => setType(event.target.value)}>
              {state.tree.children.map((group) => (
                <optgroup key={group.name} label={group.name}>
                  {group.children.map((leaf) => <option key={leaf.name}>{leaf.name}</option>)}
                </optgroup>
              ))}
            </select>
          </label>
        </div>

        <label className="field">
          Location
          <select value={location} onChange={(event) => setLocation(Number(event.target.value))}>
            {state.locations.map((place) => <option key={place.id} value={place.id}>{place.name}</option>)}
          </select>
        </label>

        <fieldset className="field">
          <legend>Urgency</legend>
          <div className="urgency-choices">
            {urgencyNames.map((name, index) => (
              <label key={name} className={urgency === index + 1 ? 'chosen' : ''}>
                <input
                  type="radio"
                  name="urgency"
                  checked={urgency === index + 1}
                  onChange={() => setUrgency(index + 1)}
                />
                <b className={`urgency-dot u${index + 1}`}>{index + 1}</b>
                {name}
              </label>
            ))}
          </div>
        </fieldset>

        <label className="field">
          Details (optional)
          <textarea
            rows={3}
            maxLength={120}
            value={details}
            onChange={(event) => setDetails(event.target.value)}
          />
        </label>

        {error && <p className="problem" role="alert">{error}</p>}

        <div className="form-actions">
          <button type="button" className="button" onClick={onClose}>Cancel</button>
          <button className="button primary">{editing ? 'Save changes' : 'Report incident'}</button>
        </div>
      </form>
    </dialog>
  )
}
