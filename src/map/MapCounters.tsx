// Live counters over the map. Each one opens a list.
import { ChevronRight, Construction, TriangleAlert, X } from 'lucide-react'
import { useState } from 'react'
import { kindIcons, kindNames, TypeIcon, Urgency } from '../components/icons'
import { Odometer } from '../components/motion'
import type { PageProps } from '../pages/PageProps'

type HudList = 'active' | 'waiting' | 'teams' | 'blocked'

interface Props extends Pick<PageProps, 'state' | 'act' | 'focusOn' | 'goTo'> {
  onPlace: (id: number) => void
}

export default function MapCounters({ state, act, focusOn, goTo, onPlace }: Props) {
  const [hudList, setHudList] = useState<HudList | null>(null)
  const active = state.incidents.filter((incident) => incident.status !== 'Resolved')
  const blocked = state.roads.filter((road) => road.blocked)
  const stations = state.locations.filter((place) => !['area', 'safe'].includes(place.kind))
  const freeTeams = stations.reduce((sum, station) => sum + station.freeTeams, 0)

  const hudItems: { id: HudList; label: string; value: number; total?: number; hot?: boolean }[] = [
    { id: 'active', label: 'Active incidents', value: active.length, hot: true },
    { id: 'waiting', label: 'Waiting for help', value: state.queue.length },
    { id: 'teams', label: 'Teams free', value: freeTeams, total: stations.length * 2 },
    { id: 'blocked', label: 'Roads blocked', value: blocked.length, total: state.roads.length },
  ]

  function roadName(id: number) {
    const road = state.roads[id]
    return `${state.locations[road.from].name} – ${state.locations[road.to].name}`
  }

  return (
    <>
      <dl>
        {hudItems.map((item) => (
          <div key={item.id} className={item.hot ? 'hot' : undefined}>
            <dt>{item.label}</dt>
            <dd>
              <button
                className="hud-button"
                aria-expanded={hudList === item.id}
                aria-label={`${item.label}: ${item.value}. Show the list`}
                onClick={() => (item.id === 'waiting' ? goTo('dispatch') : setHudList(hudList === item.id ? null : item.id))}
              >
                <Odometer value={item.value} />
                {item.total !== undefined && <small> / {item.total}</small>}
                <ChevronRight size={16} className="hud-chevron" aria-hidden />
              </button>
            </dd>
          </div>
        ))}
      </dl>

      {hudList && (
        <div className="hud-list" role="dialog" aria-label="List">
          <div className="section-title">
            <h4>{hudItems.find((item) => item.id === hudList)!.label}</h4>
            <button className="icon-button" aria-label="Close list" onClick={() => setHudList(null)}><X size={16} /></button>
          </div>
          <ul>
            {hudList === 'blocked' && (blocked.length === 0 ? <li className="empty">Every road is open.</li> : blocked.map((road) => (
              <li key={road.id}>
                <button className="hud-row" onClick={() => focusOn({ type: 'road', id: road.id })}>
                  <Construction size={16} aria-hidden /><span>{roadName(road.id)}<small>{road.km} km</small></span>
                </button>
                <button className="button small" onClick={() => act('ROAD', road.id)}>Open</button>
              </li>
            )))}
            {hudList === 'active' && (active.length === 0 ? <li className="empty">No active incidents.</li> : active.map((incident) => (
              <li key={incident.id}>
                <button className="hud-row" onClick={() => onPlace(incident.location)}>
                  <TypeIcon type={incident.type} /><span>#{incident.id} {incident.type}<small>{state.locations[incident.location].name}, {incident.status}</small></span>
                </button>
                <Urgency incident={incident} />
              </li>
            )))}
            {hudList === 'teams' && stations.map((station) => {
              const Icon = kindIcons[station.kind]
              return (
                <li key={station.id}>
                  <button className="hud-row" onClick={() => onPlace(station.id)}>
                    <span className={`place-badge small ${station.kind}`}><Icon size={14} aria-hidden /></span>
                    <span>{station.name}<small>{kindNames[station.kind]}</small></span>
                  </button>
                  <span className={station.freeTeams === 0 ? 'teams none' : 'teams'}>{station.freeTeams} of 2</span>
                </li>
              )
            })}
          </ul>
        </div>
      )}

      {state.cutOff.length > 0 && (
        <div className="map-alert">
          <TriangleAlert size={18} aria-hidden />
          <span>No open road to a safe zone:{' '}
            {state.cutOff.map((id, index) => (
              <span key={id}>{index > 0 && ', '}<button className="link-button" onClick={() => onPlace(id)}>{state.locations[id].name}</button></span>
            ))}
          </span>
        </div>
      )}
    </>
  )
}
