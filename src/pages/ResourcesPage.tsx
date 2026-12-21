// Station supplies, shelters and evacuation.
import { Footprints, MapPin, PackagePlus, ShieldCheck, TriangleAlert, Users } from 'lucide-react'
import { useState } from 'react'
import type { PageProps } from './PageProps'
import { kindIcons } from '../components/icons'

const RESTOCK_AMOUNTS = [10, 50, 500]

export default function ResourcesPage({ state, act, focusOn }: PageProps) {
  const ops = state.operations
  const [amount, setAmount] = useState(1)
  const shelters = state.locations.filter((place) => place.kind === 'safe')
  const areas = state.locations.filter((place) => place.kind === 'area')
  const homeless = areas.reduce((sum, place) => sum + ops.people[place.id], 0)
  const sheltered = shelters.reduce((sum, place) => sum + ops.sheltered[place.id], 0)
  const room = shelters.reduce((sum, place) => sum + ops.capacity[place.id], 0)

  function evacuateAll() {
    const waiting = areas.filter((place) => ops.people[place.id] > 0)
    waiting.forEach((place, index) => setTimeout(() => act('EVACUATE', place.id), index * 300))
  }

  return (
    <div className="page">
      <div className="page-title"><h2>Resources</h2></div>

      <div className="stat-row">
        <div className="stat"><span>People in shelters</span><b>{sheltered.toLocaleString()}</b><small>of {room.toLocaleString()} places</small></div>
        <div className="stat"><span>People still in areas</span><b>{homeless.toLocaleString()}</b><small>{areas.length} areas</small></div>
        <div className="stat"><span>Supplies running low</span><b>{ops.lowStock.length}</b><small>below 30 percent</small></div>
      </div>

      <div className="resources-grid">
        <section className="panel">
          <div className="section-title">
            <h3><PackagePlus size={19} aria-hidden /> Station supplies</h3>
            <span className="tag">Hash table</span>
          </div>
          <p className="muted">
            Each station keeps its stock in the C++ hash table under a key like "4:Fuel (L)". Every team sent from a
            station uses some of it.
          </p>
          <div className="restock-amount" role="group" aria-label="Restock amount">
            <span className="muted">Restock by</span>
            {RESTOCK_AMOUNTS.map((value, index) => (
              <button key={value} className="button small" aria-pressed={amount === index} onClick={() => setAmount(index)}>+{value}</button>
            ))}
          </div>
          <div className="station-stock">
            {ops.stations.map((station) => {
              const place = state.locations[station.place]
              const Icon = kindIcons[place.kind]
              return (
                <article key={station.place}>
                  <h4>
                    <span className={`place-badge small ${place.kind}`}><Icon size={14} aria-hidden /></span>
                    <button className="link-button" onClick={() => focusOn({ type: 'place', id: place.id })}>{place.name}</button>
                  </h4>
                  <ul>
                    {station.items.map((item) => {
                      const percent = Math.round((item.left / item.full) * 100)
                      const level = percent < 15 ? 'empty' : percent < 30 ? 'low' : 'ok'
                      return (
                        <li key={item.item}>
                          <span className="stock-name">{item.name}</span>
                          <span className={`meter ${level}`} title={`${item.left} of ${item.full}, ${item.use} per job`}>
                            <span style={{ width: `${Math.min(100, percent)}%` }} />
                          </span>
                          <span className="stock-left">{item.left.toLocaleString()}</span>
                          <button className="icon-button" title={`Add ${RESTOCK_AMOUNTS[amount]}`} aria-label={`Add ${RESTOCK_AMOUNTS[amount]} ${item.name} to ${place.name}`}
                            onClick={() => act('RESTOCK', place.id, item.item, RESTOCK_AMOUNTS[amount])}>+</button>
                        </li>
                      )
                    })}
                  </ul>
                </article>
              )
            })}
          </div>
        </section>

        <div className="resources-side">
          <section className="panel">
            <div className="section-title">
              <h3><TriangleAlert size={19} aria-hidden /> Running low</h3>
              <span className="tag">Sorted linked list</span>
            </div>
            <p className="muted">Each item is inserted in order, emptiest first.</p>
            {ops.lowStock.length === 0 ? <p className="empty">Every station has enough.</p> : (
              <ol className="rows">
                {ops.lowStock.map((low) => {
                  const station = ops.stations.find((item) => item.place === low.place)!
                  const item = station.items.find((entry) => entry.item === low.item)!
                  return (
                    <li key={`${low.place}-${low.item}`}>
                      <div><b>{item.name}</b><span className="muted">{state.locations[low.place].name}</span></div>
                      <span className={low.percent < 15 ? 'teams none' : 'teams'}>{low.percent}%</span>
                      <button className="button small" onClick={() => act('RESTOCK', low.place, low.item, item.full - item.left)}>Refill</button>
                    </li>
                  )
                })}
              </ol>
            )}
          </section>

          <section className="panel">
            <div className="section-title">
              <h3><ShieldCheck size={19} aria-hidden /> Shelters</h3>
              <span className="tag">Dijkstra + min heap</span>
            </div>
            <p className="muted">People go to the nearest shelter with room; when it fills, the next nearest takes the rest.</p>
            <ul className="rows">
              {shelters.map((place) => (
                <li key={place.id}>
                  <div className="grow">
                    <button className="link-button" onClick={() => focusOn({ type: 'place', id: place.id })}><b>{place.name}</b></button>
                    <span className="meter"><span style={{ width: `${(ops.sheltered[place.id] / ops.capacity[place.id]) * 100}%` }} /></span>
                  </div>
                  <span className="muted">{ops.sheltered[place.id].toLocaleString()} / {ops.capacity[place.id].toLocaleString()}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="panel">
            <div className="section-title">
              <h3><Users size={19} aria-hidden /> People to move</h3>
              <button className="button small" disabled={homeless === 0} onClick={evacuateAll}><Footprints size={15} aria-hidden />Evacuate all</button>
            </div>
            <ul className="rows people-list">
              {areas.filter((place) => ops.people[place.id] > 0).map((place) => (
                <li key={place.id}>
                  <div>
                    <b>{place.name}</b>
                    <span className="muted">{ops.people[place.id].toLocaleString()} people{ops.threat[place.id] >= 0 && `, danger ${ops.threat[place.id]} road${ops.threat[place.id] === 1 ? '' : 's'} away`}</span>
                  </div>
                  <button className="icon-button" aria-label={`Show ${place.name} on the map`} onClick={() => focusOn({ type: 'place', id: place.id })}><MapPin size={16} /></button>
                  <button className="button small" onClick={() => act('EVACUATE', place.id)}>Evacuate</button>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  )
}
