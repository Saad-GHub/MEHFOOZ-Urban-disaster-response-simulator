// Search step by step, Floyd-Warshall table, and Prim vs Kruskal.
import { GitFork, Grid3x3, Map as MapIcon, Route as RouteIcon, Waypoints } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { PageProps } from './PageProps'
import type { AllPairsData, Route, TraceStep, TreeResult } from '../engine/types'
import { useSteps } from '../utils/useSteps'
import StepControls from '../components/StepControls'

type Algorithm = 'DIJKSTRA' | 'BFS' | 'DFS'

const searches: { id: Algorithm; name: string; holder: string; order: string }[] = [
  { id: 'DIJKSTRA', name: 'Dijkstra', holder: 'Min heap (priority queue)', order: 'nearest first' },
  { id: 'BFS', name: 'BFS', holder: 'Queue', order: 'front → back' },
  { id: 'DFS', name: 'DFS', holder: 'Stack', order: 'top → bottom' },
]

type Tab = 'trace' | 'floyd' | 'mst'

function TraceView({ state, ask, showRoute }: PageProps) {
  const [algorithm, setAlgorithm] = useState<Algorithm>('DIJKSTRA')
  const [start, setStart] = useState(13)
  const [runKey, setRunKey] = useState<object | null>(null)
  const trace = useMemo(
    () => (runKey ? ask<TraceStep[]>('TRACE', algorithm, start).data ?? [] : []),
    [ask, runKey],
  )
  const steps = useSteps(trace.length, runKey, 900)
  const current = steps.step > 0 ? trace[steps.step - 1] : null
  const visited = new Set(trace.slice(0, steps.step).map((step) => step.visit))
  const about = searches.find((item) => item.id === algorithm)!
  const name = (id: number) => state.locations[id]?.name ?? '?'

  return (
    <section className="panel">
      <div className="trace-controls">
        <div className="segmented" role="group" aria-label="Algorithm">
          {searches.map((item) => (
            <button key={item.id} aria-pressed={algorithm === item.id} onClick={() => { setAlgorithm(item.id); setRunKey(null) }}>{item.name}</button>
          ))}
        </div>
        <label className="field inline">From
          <select value={start} onChange={(event) => { setStart(Number(event.target.value)); setRunKey(null) }}>
            {state.locations.map((place) => <option key={place.id} value={place.id}>{place.name}</option>)}
          </select>
        </label>
        <button className="button primary" onClick={() => setRunKey({})}><Waypoints size={17} aria-hidden />Run step by step</button>
      </div>

      {!runKey ? (
        <p className="empty">Choose a search and a starting place, then run it. Each step shows what C++ holds inside the {about.holder.toLowerCase()}.</p>
      ) : (
        <>
          <StepControls steps={steps} label="Step" />
          <div className="trace-grid">
            <div>
              <h4>Now visiting</h4>
              <p className="trace-now">{current ? name(current.visit) : 'Not started'}</p>
              <h4>{about.holder} <small className="muted">{about.order}</small></h4>
              <ol className={`holder ${algorithm.toLowerCase()}`} aria-live="polite">
                {current && current.frontier.length === 0 && <li className="muted">empty</li>}
                {current && (algorithm === 'DIJKSTRA' ? [...current.frontier].sort((x, y) => current.distance[x] - current.distance[y]) : current.frontier).map((id, index) => (
                  <li key={`${id}-${index}`}>
                    {name(id)}
                    {algorithm === 'DIJKSTRA' && current.distance[id] >= 0 && <small>{current.distance[id]} km</small>}
                  </li>
                ))}
              </ol>
              <h4>Visit order</h4>
              <ol className="visit-order">
                {trace.slice(0, steps.step).map((step, index) => <li key={index}>{name(step.visit)}</li>)}
              </ol>
              {steps.finished && trace.length > 0 && (
                <button className="button" onClick={() => {
                  const route = ask<Route>('ROUTE', algorithm, start).data
                  showRoute(route, `${about.name} from ${name(start)}`)
                }}><MapIcon size={16} aria-hidden />Show the route on the map</button>
              )}
            </div>
            <div>
              <h4>{algorithm === 'DIJKSTRA' ? 'Best distance known' : 'Roads from the start'}</h4>
              <ul className="distance-list">
                {state.locations.map((place) => {
                  const value = current?.distance[place.id] ?? -1
                  const known = value >= 0
                  return (
                    <li key={place.id} className={[known && 'known', visited.has(place.id) && 'done', current?.visit === place.id && 'now', place.kind].filter(Boolean).join(' ')}>
                      <span>{place.name}</span>
                      <b>{known ? (algorithm === 'DIJKSTRA' ? `${value} km` : value) : '∞'}</b>
                    </li>
                  )
                })}
              </ul>
            </div>
          </div>
        </>
      )}
    </section>
  )
}

function FloydView({ state, ask, showRoute }: PageProps) {
  const table = useMemo(() => ask<AllPairsData>('ALLPAIRS').data, [ask, state.roads, state.locations.length])
  const [hover, setHover] = useState<[number, number] | null>(null)
  const top = Math.max(1, ...table.distance.flat())

  function pathBetween(from: number, to: number) {
    if (table.next[from][to] < 0) return null
    const path = [from]
    while (from !== to) {
      from = table.next[from][to]
      path.push(from)
    }
    return path
  }

  function open(from: number, to: number) {
    const path = pathBetween(from, to)
    if (!path || from === to) return
    showRoute({ found: true, km: table.distance[from][to], path, visited: [] },
      `Floyd–Warshall: ${state.locations[from].name} to ${state.locations[to].name}`)
  }

  return (
    <section className="panel">
      <p className="muted">
        Floyd–Warshall finds the shortest distance between every pair of places at once, O(n³). Rows are where you
        start, columns where you go. Darker means further. Click a number to see that route on the map.
      </p>
      <p className="floyd-hover" aria-live="polite">
        {hover ? (() => {
          const [from, to] = hover
          const km = table.distance[from][to]
          return km < 0 ? `${state.locations[from].name} cannot reach ${state.locations[to].name}.` : `${state.locations[from].name} → ${state.locations[to].name}: ${km} km`
        })() : 'Point at a number to read it.'}
      </p>
      <div className="floyd-wrap">
        <table className="floyd">
          <thead>
            <tr><th />{state.locations.map((place) => <th key={place.id} title={place.name}><span>{place.name}</span></th>)}</tr>
          </thead>
          <tbody>
            {table.distance.map((row, from) => (
              <tr key={from}>
                <th>{state.locations[from].name}</th>
                {row.map((km, to) => (
                  <td key={to} className={km < 0 ? 'none' : from === to ? 'self' : undefined}
                    style={km > 0 ? { '--depth': km / top } as React.CSSProperties : undefined}
                    onMouseEnter={() => setHover([from, to])}
                    onClick={() => open(from, to)}>
                    {km < 0 ? '–' : from === to ? '·' : Math.round(km)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function TreeView({ state, ask, highlightRoads }: PageProps) {
  const trees = useMemo(() => ask<{ prim: TreeResult; kruskal: TreeResult }>('MST').data, [ask, state.roads, state.locations.length])
  const name = (road: number) => `${state.locations[state.roads[road].from].name} – ${state.locations[state.roads[road].to].name}`
  const same = Math.abs(trees.prim.km - trees.kruskal.km) < 0.05
  const items = [
    { key: 'prim', title: 'Prim', how: 'Grows one tree from a place, always adding the shortest road that reaches a new place. Uses a priority queue.', tree: trees.prim },
    { key: 'kruskal', title: 'Kruskal', how: 'Sorts every road by length and adds it unless Union-Find says both ends are already joined.', tree: trees.kruskal },
  ]
  return (
    <section className="panel">
      <p className="muted">
        A minimum spanning tree joins every place using the least total road length: the cheapest network to keep
        open after a disaster. Only open roads count.
      </p>
      <p className={same ? 'mst-verdict good' : 'mst-verdict'}>
        {same ? `Both find a ${trees.prim.km} km network. Different methods, same answer.` : `Prim ${trees.prim.km} km, Kruskal ${trees.kruskal.km} km.`}
      </p>
      <div className="mst-grid">
        {items.map(({ key, title, how, tree }) => (
          <article key={key}>
            <h4>{title}</h4>
            <p className="muted">{how}</p>
            <dl>
              <div><dt>Total length</dt><dd>{tree.km} km</dd></div>
              <div><dt>Roads used</dt><dd>{tree.roads.length}</dd></div>
              <div><dt>Roads looked at</dt><dd>{tree.checks}</dd></div>
            </dl>
            <button className="button" onClick={() => highlightRoads(tree.roads, `${title} spanning tree, ${tree.km} km`)}>
              <MapIcon size={16} aria-hidden />Show on map
            </button>
            <ol className="mst-roads">{tree.roads.map((road) => <li key={road}>{name(road)} <small>{state.roads[road].km} km</small></li>)}</ol>
          </article>
        ))}
      </div>
    </section>
  )
}

export default function AlgorithmsPage(props: PageProps) {
  const [tab, setTab] = useState<Tab>('trace')
  const tabs: { id: Tab; name: string; icon: typeof GitFork }[] = [
    { id: 'trace', name: 'Search step by step', icon: RouteIcon },
    { id: 'floyd', name: 'Every distance (Floyd–Warshall)', icon: Grid3x3 },
    { id: 'mst', name: 'Prim vs Kruskal', icon: GitFork },
  ]
  return (
    <div className="page">
      <div className="page-title"><h2>Algorithms</h2></div>
      <div className="tabs" role="tablist">
        {tabs.map(({ id, name, icon: Icon }) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}><Icon size={17} aria-hidden />{name}</button>
        ))}
      </div>
      {tab === 'trace' && <TraceView {...props} />}
      {tab === 'floyd' && <FloydView {...props} />}
      {tab === 'mst' && <TreeView {...props} />}
    </div>
  )
}
