// Incident table with search, sort and actions.
import { Download, MapPin, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { downloadIncidents } from '../utils/csv'
import { useState } from 'react'
import { motionOff } from '../components/motion'
import type { PageProps } from './PageProps'
import { TypeIcon, Urgency } from '../components/icons'
import type { Incident, SearchData } from '../engine/types'

export default function IncidentsPage({ state, act, ask, openForm, focusOn }: PageProps) {
  const [text, setText] = useState('')
  const [leaving, setLeaving] = useState<string[]>([])

  // Wait for the row animation before deleting
  function remove(id: string) {
    setLeaving((list) => [...list, id])
    setTimeout(() => {
      act('DELETE', id)
      setLeaving((list) => list.filter((item) => item !== id))
    }, motionOff() ? 0 : 380)
  }

  const query = text.trim().toLowerCase()
  const searchingById = /^[a-z]{1,2}\d+$/.test(query)
  const searchedId = query.toUpperCase()
  const found = searchingById ? ask<SearchData>('SEARCH', searchedId) : null

  function matches(incident: Incident) {
    if (searchingById) return incident.id === searchedId
    const words = [incident.type, state.locations[incident.location].name, incident.details, incident.status, incident.urgencyName]
    return words.join(' ').toLowerCase().includes(query)
  }
  const shown = state.incidents.filter(matches)

  return (
    <div className="page">
      <div className="page-title">
        <h2>Incidents <span className="title-count">{state.incidents.length}</span></h2>
        <div className="button-row">
          <button className="button" disabled={state.incidents.length === 0} onClick={() => downloadIncidents(state)}>
            <Download size={18} aria-hidden />Export CSV
          </button>
          <button className="button primary" onClick={() => openForm({ location: 0 })}>
            <Plus size={18} aria-hidden />Report incident
          </button>
        </div>
      </div>

      <div className="toolbar">
        <label className="search">
          <Search size={18} aria-hidden />
          <input
            type="search"
            aria-label="Search incidents"
            placeholder="Search by ID (F1), type, place or status"
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        </label>
        <div className="sort" role="group" aria-label="Sort the linked list">
          <span className="muted">Sort by</span>
          {['urgency', 'id', 'type'].map((key) => (
            <button key={key} className="button small" onClick={() => act('SORT', key)}>
              {key === 'id' ? 'ID' : key === 'type' ? 'Type' : 'Urgency'}
            </button>
          ))}
        </div>
      </div>

      {found && state.incidents.length > 0 && (
        <p className="search-report">
          {found.ok ? `Found ${searchedId}.` : `No incident has the ID ${searchedId}.`}{' '}
          The linked list checked <b>{found.data.listSteps}</b>{' '}
          {found.data.listSteps === 1 ? 'node' : 'nodes'}, the AVL tree checked{' '}
          <b>{found.data.treePath.length}</b> ({found.data.treePath.join(' → ')}).
        </p>
      )}

      {shown.length === 0 ? (
        <p className="empty">
          {state.incidents.length === 0
            ? 'No incidents yet. Report one, or load a scenario from the top bar.'
            : 'No incidents match your search.'}
        </p>
      ) : (
        <div className="table-wrap">
          <table className="incident-table">
            <thead>
              <tr>
                <th>ID</th><th>Type</th><th>Place</th><th>Urgency</th><th>Status</th><th>Time</th>
                <th><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {shown.map((incident) => {
                const queuePlace = state.queue.indexOf(incident.id) + 1
                const canEdit = incident.status === 'Reported' || incident.status === 'Waiting'
                return (
                  <tr key={incident.id} className={leaving.includes(incident.id) ? 'leaving' : undefined}>
                    <td className="id">{incident.id}</td>
                    <td>
                      <span className="type"><TypeIcon type={incident.type} /><b>{incident.type}</b></span>
                      {incident.details && <span className="muted details">{incident.details}</span>}
                    </td>
                    <td>{state.locations[incident.location].name}</td>
                    <td><Urgency incident={incident} /></td>
                    <td>
                      <span className={`status ${incident.status.toLowerCase()}`}>{incident.status}</span>
                      {queuePlace > 0 && <span className="muted details">Number {queuePlace} in queue</span>}
                      {incident.status === 'Dispatched' && (
                        <span className="muted details">From {state.locations[incident.station].name}</span>
                      )}
                    </td>
                    <td>{incident.time}</td>
                    <td>
                      <div className="row-actions">
                        <button
                          className="icon-button"
                          aria-label={`Show incident ${incident.id} on the map`}
                          title="Show on map"
                          onClick={() => focusOn({ type: 'place', id: incident.location })}
                        >
                          <MapPin size={17} />
                        </button>
                        {incident.status === 'Reported' && (
                          <button className="button small" onClick={() => act('REQUEST', incident.id)}>Request help</button>
                        )}
                        {incident.status === 'Dispatched' && (
                          <button className="button small" onClick={() => act('RESOLVE', incident.id)}>Resolve</button>
                        )}
                        {canEdit && (
                          <button
                            className="icon-button"
                            aria-label={`Edit incident ${incident.id}`}
                            title="Edit"
                            onClick={() => openForm({ incident })}
                          >
                            <Pencil size={17} />
                          </button>
                        )}
                        <button
                          className="icon-button danger"
                          aria-label={`Delete incident ${incident.id}`}
                          title="Delete"
                          disabled={leaving.includes(incident.id)}
                          onClick={() => remove(incident.id)}
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
