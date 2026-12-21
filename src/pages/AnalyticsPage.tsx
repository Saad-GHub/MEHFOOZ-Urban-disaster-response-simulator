// Charts of the current incidents and a comparison of three sorting algorithms.
import { BarChart3, Download, Timer } from 'lucide-react'
import { useMemo } from 'react'
import type { PageProps } from './PageProps'
import { downloadIncidents } from '../utils/csv'
import { TypeIcon } from '../components/icons'
import type { SortResult } from '../engine/types'

interface Bar { label: React.ReactNode; value: number; key: string; tone?: string; note?: string }

/** Horizontal bar chart. */
function Bars({ bars, unit, sort = true }: { bars: Bar[]; unit: string; sort?: boolean }) {
  const list = sort ? [...bars].sort((a, b) => b.value - a.value) : bars
  const top = Math.max(1, ...list.map((bar) => bar.value))
  if (list.every((bar) => bar.value === 0)) return <p className="empty">Nothing to count yet.</p>
  return (
    <ul className="bars">
      {list.map((bar) => (
        <li key={bar.key} title={`${bar.value} ${unit}${bar.note ? `, ${bar.note}` : ''}`}>
          <span className="bar-label">{bar.label}</span>
          <span className="bar-track"><span className={`bar-fill ${bar.tone ?? ''}`} style={{ width: `${(bar.value / top) * 100}%` }} /></span>
          <span className="bar-value">{bar.value}</span>
        </li>
      ))}
    </ul>
  )
}

export default function AnalyticsPage({ state, ask }: PageProps) {
  const { incidents, locations } = state
  const ranks = useMemo(() => ask<SortResult[]>('RANK').data, [ask, incidents])

  const count = (test: (index: number) => boolean) => incidents.filter((_, index) => test(index)).length
  const types = [...new Set(incidents.map((incident) => incident.type))]
  const statuses = ['Reported', 'Waiting', 'Dispatched', 'Resolved'] as const
  const stations = locations.filter((place) => !['area', 'safe'].includes(place.kind))
  const resolved = count((i) => incidents[i].status === 'Resolved')
  const average = incidents.length ? incidents.reduce((sum, incident) => sum + incident.urgency, 0) / incidents.length : 0
  const blocked = state.roads.filter((road) => road.blocked).length
  const fewest = Math.min(...ranks.map((rank) => rank.comparisons))

  return (
    <div className="page">
      <div className="page-title">
        <h2>Analytics</h2>
        <button className="button" disabled={incidents.length === 0} onClick={() => downloadIncidents(state)}>
          <Download size={18} aria-hidden />Export CSV
        </button>
      </div>

      <div className="stat-row">
        <div className="stat"><span>Incidents</span><b>{incidents.length}</b><small>{resolved} resolved</small></div>
        <div className="stat"><span>Resolved</span><b>{incidents.length ? Math.round((resolved / incidents.length) * 100) : 0}%</b><small>of all incidents</small></div>
        <div className="stat"><span>Average urgency</span><b>{average.toFixed(1)}</b><small>out of 5</small></div>
        <div className="stat"><span>Roads blocked</span><b>{blocked}</b><small>of {state.roads.length}</small></div>
      </div>

      <div className="analytics-grid">
        <section className="panel">
          <h3>By type</h3>
          <Bars unit="incidents" bars={types.map((type) => ({
            key: type, value: count((i) => incidents[i].type === type),
            label: <><TypeIcon type={type} size={15} /> {type}</>,
          }))} />
        </section>

        <section className="panel">
          <h3>By status</h3>
          <Bars unit="incidents" sort={false} bars={statuses.map((status) => ({
            key: status, value: count((i) => incidents[i].status === status), label: status,
          }))} />
        </section>

        <section className="panel">
          <h3>By urgency</h3>
          <Bars unit="incidents" sort={false} bars={[5, 4, 3, 2, 1].map((level) => ({
            key: String(level), value: count((i) => incidents[i].urgency === level), tone: `u${level}`,
            label: <><b className={`urgency-dot u${level}`}>{level}</b> {['', 'Low', 'Moderate', 'High', 'Severe', 'Critical'][level]}</>,
          }))} />
        </section>

        <section className="panel">
          <h3>Jobs per station</h3>
          <Bars unit="jobs" bars={stations.map((place) => ({
            key: String(place.id), label: place.name,
            value: incidents.filter((incident) => incident.station === place.id && ['Dispatched', 'Resolved'].includes(incident.status)).length,
            note: `${place.freeTeams} of 2 teams free`,
          }))} />
        </section>

        <section className="panel wide">
          <div className="section-title">
            <h3><Timer size={19} aria-hidden /> Sorting race</h3>
            <span className="tag">Quick, heap and insertion sort in C++</span>
          </div>
          <p className="muted">
            The same {incidents.length} incidents sorted by urgency, most urgent first. Fewer comparisons means less work.
          </p>
          {incidents.length < 2 ? <p className="empty">Add at least two incidents to race.</p> : (
            <div className="sort-race">
              {ranks.map((rank) => (
                <article key={rank.name} className={rank.comparisons === fewest ? 'winner' : undefined}>
                  <h4>{rank.name}{rank.comparisons === fewest && <span className="tag">Fewest</span>}</h4>
                  <dl>
                    <div><dt>Comparisons</dt><dd>{rank.comparisons}</dd></div>
                    <div><dt>Swaps or moves</dt><dd>{rank.swaps}</dd></div>
                  </dl>
                  <span className="bar-track"><span className="bar-fill" style={{ width: `${(rank.comparisons / Math.max(...ranks.map((item) => item.comparisons))) * 100}%` }} /></span>
                  <ol className="sorted-ids">{rank.order.map((id) => <li key={id}>#{id}</li>)}</ol>
                </article>
              ))}
            </div>
          )}
          <p className="muted small-print"><BarChart3 size={14} aria-hidden /> Quick sort: O(n log n) on average. Heap sort: O(n log n) always. Insertion sort: O(n²), but fast on short or nearly sorted lists.</p>
        </section>
      </div>
    </div>
  )
}
