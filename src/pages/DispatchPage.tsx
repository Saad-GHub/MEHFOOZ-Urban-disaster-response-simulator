// Waiting requests in two orders: FIFO queue and priority queue.
import { Check, Send } from 'lucide-react'
import CallsPanel from '../components/CallsPanel'
import type { PageProps } from './PageProps'
import { kindIcons, TypeIcon, Urgency } from '../components/icons'
import type { Incident, State } from '../engine/types'

function WaitingList({ incidents, state }: { incidents: Incident[]; state: State }) {
  if (incidents.length === 0) return <p className="empty">No requests are waiting.</p>
  return (
    <ol className="waiting">
      {incidents.map((incident, index) => (
        <li key={incident.id} className={index === 0 ? 'next' : ''}>
          <TypeIcon type={incident.type} size={20} />
          <div>
            <b>#{incident.id} {incident.type}</b>
            <span className="muted">{state.locations[incident.location].name}, request {incident.ticket}</span>
          </div>
          <Urgency incident={incident} />
        </li>
      ))}
    </ol>
  )
}

export default function DispatchPage(props: PageProps & { callsOn: boolean; onCalls: () => void }) {
  const { state, act } = props
  const byId = (id: number) => state.incidents.find((incident) => incident.id === id)!
  const oldestFirst = state.queue.map(byId)
  // A heap array is only partly sorted
  const urgentFirst = state.heap.map(byId).sort((a, b) => b.urgency - a.urgency || a.ticket - b.ticket)

  const reported = state.incidents.filter((incident) => incident.status === 'Reported')
  const working = state.incidents.filter((incident) => incident.status === 'Dispatched')
  const stations = state.locations.filter((place) => !['area', 'safe'].includes(place.kind))
  const nothingWaiting = state.queue.length === 0

  return (
    <div className="page">
      <div className="page-title"><h2>Dispatch</h2></div>

      <div className="dispatch-orders">
        <section className="panel">
          <h3>Oldest first</h3>
          <p className="muted">FIFO queue. Whoever asked first gets help first.</p>
          <WaitingList incidents={oldestFirst} state={state} />
          <button className="button primary" disabled={nothingWaiting} onClick={() => act('DISPATCH', 'FIFO')}>
            <Send size={17} aria-hidden />
            {nothingWaiting ? 'Send team' : `Send team to #${oldestFirst[0].id}`}
          </button>
        </section>
        <section className="panel">
          <h3>Most urgent first</h3>
          <p className="muted">Priority queue (max heap). Same requests, ordered by urgency.</p>
          <WaitingList incidents={urgentFirst} state={state} />
          <button className="button primary" disabled={nothingWaiting} onClick={() => act('DISPATCH', 'URGENT')}>
            <Send size={17} aria-hidden />
            {nothingWaiting ? 'Send team' : `Send team to #${urgentFirst[0].id}`}
          </button>
        </section>
      </div>

      <CallsPanel {...props} />

      <div className="dispatch-more">
        <section>
          <h3>Teams at work</h3>
          {working.length === 0 ? <p className="empty">No teams are out.</p> : (
            <ul className="rows">
              {working.map((incident) => (
                <li key={incident.id}>
                  <TypeIcon type={incident.type} />
                  <div>
                    <b>#{incident.id} {incident.type}</b>
                    <span className="muted">
                      {state.locations[incident.station].name} to {state.locations[incident.location].name}
                    </span>
                  </div>
                  <button className="button small" onClick={() => act('RESOLVE', incident.id)}>
                    <Check size={15} aria-hidden />Resolve
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h3>Help not requested yet</h3>
          {reported.length === 0 ? <p className="empty">Every incident has been handled or is waiting.</p> : (
            <ul className="rows">
              {reported.map((incident) => (
                <li key={incident.id}>
                  <TypeIcon type={incident.type} />
                  <div>
                    <b>#{incident.id} {incident.type}</b>
                    <span className="muted">{state.locations[incident.location].name}</span>
                  </div>
                  <button className="button small" onClick={() => act('REQUEST', incident.id)}>Request help</button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h3>Stations</h3>
          <ul className="rows">
            {stations.map((place) => {
              const Icon = kindIcons[place.kind]
              return (
                <li key={place.id}>
                  <span className={`place-badge small ${place.kind}`}><Icon size={15} aria-hidden /></span>
                  <div><b>{place.name}</b></div>
                  <span className={place.freeTeams === 0 ? 'teams none' : 'teams'}>{place.freeTeams} of 2 free</span>
                </li>
              )
            })}
          </ul>
        </section>
      </div>
    </div>
  )
}
