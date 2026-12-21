// City map page: the chosen place, its evacuation route and the live counters.
import { Footprints, GitCompareArrows, Plus, Route as RouteIcon, Truck, Users, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { kindIcons, kindNames, TypeIcon, Urgency } from '../components/icons'
import StepControls from '../components/StepControls'
import type { LocationKind, PathsData, Route, TourData } from '../engine/types'
import AddPlaceForm from '../map/AddPlaceForm'
import CityMap, { type Focus } from '../map/CityMap'
import MapCounters from '../map/MapCounters'
import type { ContextAction } from '../map/MapMenu'
import type { Theme } from '../map/mapStyle'
import PlaceSearch from '../map/PlaceSearch'
import RepairPlan from '../map/RepairPlan'
import SpreadPanel from '../map/SpreadPanel'
import { useSteps } from '../utils/useSteps'
import type { PageProps } from './PageProps'

/** On phones the page scrolls, so bring the map back into view. */
function scrollToMap() {
  document.querySelector('.map-layer')?.scrollTo({ top: 0, behavior: 'smooth' })
}

type Algorithm = 'DIJKSTRA' | 'BFS' | 'DFS'

const algorithms: { id: Algorithm; name: string; about: string; color: string; offset: number }[] = [
  { id: 'DIJKSTRA', name: 'Dijkstra', about: 'Shortest distance', color: '#46b4ff', offset: 0 },
  { id: 'BFS', name: 'BFS', about: 'Fewest roads', color: '#ffb62e', offset: 6 },
  { id: 'DFS', name: 'DFS', about: 'First route found going deep', color: '#d98bff', offset: -6 },
]

/** The route to search. A new object restarts the animation. */
interface Query {
  from: number
  algorithm: Algorithm
  pathIndex: number | null   // chosen row of "All routes"
}

/** A route shown by another page or a dispatch. */
export interface ShownRoute {
  route: Route
  title: string
  isTeam: boolean
}

function roadCount(route: Route) {
  const count = route.path.length - 1
  return `${count} road${count === 1 ? '' : 's'}`
}

interface Props extends PageProps {
  theme: Theme
  shown: ShownRoute | null
  clearShown: () => void
  onMapReady: () => void
  focus: Focus | null
  /** Roads highlighted by another page. */
  highlight: { roads: number[]; title: string } | null
  clearHighlight: () => void
}

export default function MapPage(props: Props) {
  const { state, act, ask, openForm, theme, shown, clearShown, onMapReady, focus, focusOn, goTo, showRoute, clock, notify } = props
  const ops = state.operations
  const [selected, setSelected] = useState(10)
  const [algorithm, setAlgorithm] = useState<Algorithm>('DIJKSTRA')
  const [query, setQuery] = useState<Query | null>(null)
  const [compare, setCompare] = useState(false)
  const [newPlaceAt, setNewPlaceAt] = useState<[number, number] | null>(null)
  const [waitingFor, setWaitingFor] = useState<string | null>(null)
  const [linkTo, setLinkTo] = useState('')
  const [repairRoads, setRepairRoads] = useState<number[]>([])

  // Runs again when the roads change
  const results = useMemo(() => {
    if (!query || !state.locations[query.from]) return null
    const find = (name: Algorithm) => ask<Route>('ROUTE', name, query.from).data
    return {
      DIJKSTRA: find('DIJKSTRA'),
      BFS: find('BFS'),
      DFS: find('DFS'),
      all: ask<PathsData>('PATHS', query.from).data,
    }
  }, [query, state.roads])

  const searchRoute = query && results ? results[query.algorithm] : null
  const listedRoute = query?.pathIndex != null ? results?.all.routes[query.pathIndex] : undefined
  const route = shown?.route ?? listedRoute ?? searchRoute
  const visited = shown || listedRoute || compare ? [] : searchRoute?.visited ?? []
  const steps = useSteps(visited.length, query)

  // Select the place that another page opened
  useEffect(() => {
    if (focus?.type === 'place' && state.locations[focus.id]) setSelected(focus.id)
  }, [focus])

  // Select a new place after C++ has added it
  useEffect(() => {
    if (!waitingFor) return
    const made = state.locations.find((item) => item.name === waitingFor)
    if (made) {
      setWaitingFor(null)
      selectPlace(made.id)
    }
  }, [state.locations, waitingFor])

  const place = state.locations[selected] ?? state.locations[0]
  const PlaceIcon = kindIcons[place.kind]
  const incidentsHere = state.incidents.filter((incident) => incident.location === place.id)
  const isStation = !['area', 'safe'].includes(place.kind)
  const neighbours = new Set(place.edges.map((edge) => edge.to))
  const linkable = state.locations.filter((item) => item.id !== place.id && !neighbours.has(item.id))

  function search(from: number, name: Algorithm, pathIndex: number | null = null) {
    clearShown()
    setQuery({ from, algorithm: name, pathIndex })
  }

  function selectPlace(id: number, fly = true) {
    setSelected(id)
    if (fly) focusOn({ type: 'place', id })
    if (query) search(id, algorithm)
  }

  function selectAlgorithm(name: Algorithm) {
    setAlgorithm(name)
    if (query) search(selected, name)
  }

  function clearRoute() {
    clearShown()
    setQuery(null)
    setCompare(false)
  }

  function onContext(action: ContextAction, id: number, at: [number, number]) {
    if (action === 'add-place') {
      setNewPlaceAt(at)
      return
    }
    selectPlace(id, false)
    if (action === 'report') openForm({ location: id })
    if (action === 'route') search(id, algorithm)
    if (action === 'evacuate') act('EVACUATE', id)
  }

  function addPlace(name: string, kind: LocationKind) {
    act('PLACE', name, kind, newPlaceAt![1].toFixed(5), newPlaceAt![0].toFixed(5))
    setWaitingFor(name)
    setNewPlaceAt(null)
  }

  function planTour() {
    const answer = ask<TourData>('TOUR', place.id)
    if (!answer.ok) {
      notify(false, answer.message)
      return
    }
    const tour = answer.data
    const order = tour.incidents.map((id) => `#${id}`).join(' → ')
    showRoute({ found: true, km: tour.km, path: tour.path, visited: [] },
      `Tour from ${place.name}: ${order}${tour.unreachable.length ? `. Cannot reach ${tour.unreachable.map((id) => `#${id}`).join(', ')}` : ''}`)
  }

  return (
    <div className="map-page">
      <section className="map-area" aria-label="Map">
        <div className="hud">
          <MapCounters
            state={state}
            act={act}
            focusOn={(target) => { scrollToMap(); focusOn(target) }}
            goTo={goTo}
            onPlace={(id) => { scrollToMap(); selectPlace(id) }}
          />
          <PlaceSearch state={state} ask={ask} onFound={(id) => selectPlace(id)} />
        </div>
        <CityMap
          state={state}
          theme={theme}
          repair={props.highlight?.roads ?? repairRoads}
          onReady={onMapReady}
          selected={place.id}
          onSelect={(id) => selectPlace(id, false)}
          onToggleRoad={(road) => act('ROAD', road)}
          visited={visited.slice(0, steps.step)}
          path={route?.found && steps.finished && !compare ? route.path : []}
          isTeamRoute={shown?.isTeam ?? false}
          focus={focus}
          compare={compare && results && !shown
            ? algorithms.filter((item) => results[item.id].found).map((item) => ({ path: results[item.id].path, color: item.color, offset: item.offset }))
            : []}
          onContext={onContext}
        />
        <div className="map-footer">
          {props.highlight ? (
            <p className="legend">
              <span className="key repair-key" /> {props.highlight.title}
              <button className="link-button" onClick={props.clearHighlight}>Hide</button>
            </p>
          ) : visited.length > 0
            ? <StepControls steps={steps} label="Places searched" />
            : <p className="legend">Click a place to select it. Click a road to block or open it. Right-click for more.</p>}
          <ul className="legend">
            <li><i className="key safe" />Safe zone</li>
            <li><i className="key fire" />Fire</li>
            <li><i className="key hospital" />Hospital</li>
            <li><i className="key police" />Police</li>
            <li><i className="key u5 round" />Urgency 1 to 5</li>
          </ul>
        </div>
      </section>

      <aside className="map-side">
        <section>
          <div className="place-title">
            <span className={`place-badge ${place.kind}`}><PlaceIcon size={20} aria-hidden /></span>
            <div>
              <h2>{place.name}</h2>
              <p className="muted">
                {kindNames[place.kind]}
                {isStation && `, ${place.freeTeams} of 2 teams free`}
                {place.id >= ops.basePlaces && ', added in the editor'}
              </p>
            </div>
          </div>
          <label className="field">
            Change place
            <select value={place.id} onChange={(event) => selectPlace(Number(event.target.value))}>
              {state.locations.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>

          {place.kind === 'area' && (
            <div className="people-row">
              <Users size={18} aria-hidden />
              <span><b>{ops.people[place.id].toLocaleString()}</b> people still here</span>
              <button className="button small" disabled={ops.people[place.id] === 0} onClick={() => act('EVACUATE', place.id)}>
                <Footprints size={15} aria-hidden />Evacuate
              </button>
            </div>
          )}
          {place.kind === 'safe' && (
            <div className="shelter-meter">
              <span>Shelter: <b>{ops.sheltered[place.id].toLocaleString()}</b> of {ops.capacity[place.id].toLocaleString()} people</span>
              <span className="meter"><span style={{ width: `${(ops.sheltered[place.id] / ops.capacity[place.id]) * 100}%` }} /></span>
            </div>
          )}

          {incidentsHere.length > 0 && (
            <ul className="place-incidents">
              {incidentsHere.map((incident) => (
                <li key={incident.id}>
                  <TypeIcon type={incident.type} />
                  <div>
                    <b>#{incident.id} {incident.type}</b>
                    <span className="muted">{incident.status}{incident.details && `, ${incident.details}`}</span>
                  </div>
                  <Urgency incident={incident} />
                </li>
              ))}
            </ul>
          )}
          <div className="button-row">
            <button className="button" onClick={() => openForm({ location: place.id })}>
              <Plus size={18} aria-hidden />Report incident here
            </button>
            {isStation && (
              <button className="button" onClick={planTour} title="One vehicle visits every incident this station handles">
                <Truck size={18} aria-hidden />Plan a tour
              </button>
            )}
          </div>
          <details>
            <summary>Roads from here ({place.edges.length})</summary>
            <ul className="rows">
              {place.edges.map((edge) => {
                const road = state.roads[edge.road]
                const name = state.locations[edge.to].name
                return (
                  <li key={edge.road}>
                    <div>
                      <button className="link-button" onClick={() => focusOn({ type: 'road', id: road.id })}><b>{name}</b></button>
                      <span className="muted">{road.km} km{road.blocked && ', blocked'}</span>
                    </div>
                    <button
                      className="button small"
                      aria-label={`${road.blocked ? 'Open' : 'Block'} road to ${name}`}
                      onClick={() => act('ROAD', road.id)}
                    >
                      {road.blocked ? 'Open' : 'Block'}
                    </button>
                  </li>
                )
              })}
            </ul>
          </details>
          <details>
            <summary>Build a new road</summary>
            <div className="link-form">
              <select aria-label="Join to" value={linkTo} onChange={(event) => setLinkTo(event.target.value)}>
                <option value="">Join {place.name} to…</option>
                {linkable.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
              <button className="button small" disabled={!linkTo} onClick={() => { act('LINK', place.id, Number(linkTo)); setLinkTo('') }}>Build</button>
            </div>
            <p className="muted">Right-click the map to add a brand new place.</p>
          </details>
        </section>

        <SpreadPanel state={state} act={act} clock={clock} />
        <RepairPlan state={state} act={act} ask={ask} focusOn={focusOn} onShow={setRepairRoads} />

        <section>
          <h2>Route to a safe zone</h2>
          <fieldset className="algorithms">
            <legend className="sr-only">Search method</legend>
            {algorithms.map(({ id, name, about, color }) => {
              const result = results?.[id]
              return (
                <label key={id} className={algorithm === id ? 'algorithm chosen' : 'algorithm'}>
                  <input type="radio" name="algorithm" checked={algorithm === id} onChange={() => selectAlgorithm(id)} />
                  <span><b>{compare && <i className="swatch" style={{ background: color }} />}{name}</b><small>{about}</small></span>
                  {result && (
                    <span className="algorithm-result">
                      {result.found ? <><b>{result.km} km</b><small>{roadCount(result)}</small></> : <b>No route</b>}
                    </span>
                  )}
                </label>
              )
            })}
          </fieldset>
          <div className="button-row">
            <button className="button primary" onClick={() => search(place.id, algorithm)}>
              <RouteIcon size={18} aria-hidden />Find route
            </button>
            <button
              className="button"
              aria-pressed={compare}
              onClick={() => { if (!query) search(place.id, algorithm); setCompare(!compare) }}
            >
              <GitCompareArrows size={18} aria-hidden />Compare all 3
            </button>
          </div>
        </section>

        {route && (
          <section aria-live="polite">
            <div className="section-title">
              <h2>{shown ? (shown.isTeam ? 'Team route' : 'Route') : listedRoute ? 'Chosen route' : compare ? 'All three routes' : 'Route found'}</h2>
              <button className="icon-button" aria-label="Clear route" onClick={clearRoute}><X size={18} /></button>
            </div>
            {shown && !shown.isTeam && <p>{shown.title}</p>}
            {!route.found ? (
              <p className="problem">
                Every road from {state.locations[query?.from ?? place.id].name} to a safe zone is blocked.
                Open a road on the map to make a route.
              </p>
            ) : route.path.length === 1 ? (
              <p>{state.locations[route.path[0]].name} {shown?.isTeam ? 'is already at the incident.' : 'is already a safe zone.'}</p>
            ) : (
              <>
                <p className="muted">{route.km} km, {roadCount(route)}</p>
                <ol className="route-stops">
                  {route.path.map((id, index) => <li key={`${id}-${index}`}>{state.locations[id].name}</li>)}
                </ol>
              </>
            )}
          </section>
        )}

        {query && !shown && results && results.all.total > 1 && (
          <section>
            <h2>All routes</h2>
            <p className="muted">
              Recursive DFS found {results.all.total} routes of up to 6 roads.
              {results.all.total > results.all.routes.length && ` These are the ${results.all.routes.length} shortest.`}
            </p>
            <ul className="path-list">
              {results.all.routes.map((item, index) => (
                <li key={index}>
                  <button aria-pressed={query.pathIndex === index} onClick={() => { setCompare(false); search(query.from, algorithm, index) }}>
                    <span>To {state.locations[item.path[item.path.length - 1]].name}</span>
                    <span className="muted">{item.km} km, {roadCount(item)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </aside>

      {newPlaceAt && (
        <AddPlaceForm at={newPlaceAt} onAdd={addPlace} onClose={() => setNewPlaceAt(null)} />
      )}
    </div>
  )
}
