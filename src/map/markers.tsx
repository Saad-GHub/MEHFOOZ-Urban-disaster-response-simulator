// Things drawn on the map with React: pins and vehicles.
import { Ambulance, Bus, Flame, Siren, Truck, type LucideIcon } from 'lucide-react'
import { Marker, type Map } from 'maplibre-gl'
import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { kindIcons, kindNames, TypeIcon } from '../components/icons'
import { motionOff } from '../components/motion'
import type { Incident, Location, LocationKind, State } from '../engine/types'
import type { Line } from './mapStyle'

const vehicleIcons: Record<LocationKind, LucideIcon> = {
  area: Bus, safe: Bus, fire: Flame, hospital: Ambulance, police: Siren,
}

/** Puts React content at a point on the map. */
export function MapMarker({ map, at, zIndex, children }: {
  map: Map; at: [number, number]; zIndex?: number; children: ReactNode
}) {
  const [element] = useState(() => document.createElement('div'))
  const [lng, lat] = at
  useEffect(() => {
    const marker = new Marker({ element }).setLngLat([lng, lat]).addTo(map)
    return () => { marker.remove() }
  }, [map, element, lng, lat])
  useEffect(() => {
    element.style.zIndex = String(zIndex ?? 1)
  }, [element, zIndex])
  return createPortal(children, element)
}

/** Drives along a line. Buses repeat the trip, response teams stop at the end. */
export function Vehicle({ map, line, kind, repeat }: { map: Map; line: Line; kind: LocationKind; repeat: boolean }) {
  const [element] = useState(() => document.createElement('div'))
  const Icon = vehicleIcons[kind] ?? Truck

  useEffect(() => {
    // Distance from the start to each point
    const distances = [0]
    for (let i = 1; i < line.length; i++) {
      distances.push(distances[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]))
    }
    const total = distances[distances.length - 1]
    const duration = Math.min(7000, Math.max(2600, total * 60000))

    function pointAt(distance: number): [number, number] {
      const next = Math.max(1, distances.findIndex((value) => value >= distance))
      const part = (distance - distances[next - 1]) / (distances[next] - distances[next - 1] || 1)
      const [a, b] = [line[next - 1], line[next]]
      return [a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part]
    }

    const marker = new Marker({ element }).setLngLat(motionOff() ? line[line.length - 1] : line[0]).addTo(map)
    element.style.zIndex = '20'
    let frame = 0
    const start = performance.now()
    function move(now: number) {
      const trips = (now - start) / duration
      marker.setLngLat(pointAt(total * (repeat ? trips % 1 : Math.min(1, trips))))
      if (repeat || trips < 1) frame = requestAnimationFrame(move)
    }
    if (!motionOff()) frame = requestAnimationFrame(move)
    return () => {
      cancelAnimationFrame(frame)
      marker.remove()
    }
  }, [map, line, repeat, element])

  return createPortal(<span className={`vehicle ${kind}`}><Icon size={20} /></span>, element)
}

/** Text of a pin's hover card. */
export function cardLines(state: State, place: Location, incidents: Incident[]) {
  const ops = state.operations
  const lines = incidents.map((incident) => `#${incident.id} ${incident.type}, ${incident.urgencyName.toLowerCase()}, ${incident.status.toLowerCase()}`)
  if (['fire', 'hospital', 'police'].includes(place.kind)) lines.push(`${place.freeTeams} of 2 teams free`)
  if (place.kind === 'safe') lines.push(`Shelter: ${ops.sheltered[place.id].toLocaleString()} of ${ops.capacity[place.id].toLocaleString()} people`)
  if (place.kind === 'area') lines.push(`${ops.people[place.id].toLocaleString()} people still here`)
  const open = place.edges.filter((edge) => !state.roads[edge.road].blocked).length
  lines.push(`${open} of ${place.edges.length} roads open`)
  const hops = ops.threat[place.id]
  if (hops > 0) lines.push(`Danger ${hops} road${hops === 1 ? '' : 's'} away`)
  return lines
}

export function Pin({ place, incidents, isSelected, isCutOff, visitNumber, threat, card, onPress }: {
  place: Location; incidents: Incident[]; isSelected: boolean; isCutOff: boolean
  visitNumber: number; threat: number; card: string[]; onPress: () => void
}) {
  const worst = [...incidents].sort((a, b) => b.urgency - a.urgency)[0]
  const KindIcon = kindIcons[place.kind]
  const helpOnSite = incidents.length > 0 && incidents.every((incident) => incident.status === 'Dispatched')
  const classes = [
    'pin', place.kind, worst && `incident u${worst.urgency}`, helpOnSite && 'helped',
    isSelected && 'selected', isCutOff && 'cut-off', visitNumber > 0 && 'visited',
    threat > 0 && `threat t${threat}`,
  ].filter(Boolean).join(' ')
  const label = [
    place.name, kindNames[place.kind], worst && `${worst.urgencyName} ${worst.type}`, isCutOff && 'cut off',
  ].filter(Boolean).join(', ')

  return (
    <button className={classes} aria-label={label} aria-pressed={isSelected} onClick={onPress}>
      <span className="pin-head">
        {worst ? <TypeIcon type={worst.type} size={19} /> : place.kind !== 'area' && <KindIcon size={17} />}
      </span>
      {incidents.length > 1 && <b className="pin-count">{incidents.length}</b>}
      {visitNumber > 0 && <b className="pin-visit">{visitNumber}</b>}
      <span className="pin-name">{place.name}</span>
      <span className="pin-card" aria-hidden>
        <b>{place.name}</b>
        {card.map((line, index) => <span key={index}>{line}</span>)}
      </span>
    </button>
  )
}
