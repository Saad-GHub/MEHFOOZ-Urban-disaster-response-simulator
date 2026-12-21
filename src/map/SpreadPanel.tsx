// Spreads fires and floods step by step, and evacuates the areas in danger.
import { Flame, Footprints } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Toggle } from '../components/motion'
import type { PageProps } from '../pages/PageProps'

export default function SpreadPanel({ state, act, clock }: Pick<PageProps, 'state' | 'act' | 'clock'>) {
  const ops = state.operations
  const [autoSpread, setAutoSpread] = useState(false)
  const threatened = state.locations.filter((place) => place.kind === 'area' && ops.threat[place.id] >= 0 && ops.people[place.id] > 0)

  useEffect(() => {
    if (!autoSpread) return
    if (ops.spreading.length === 0) {
      setAutoSpread(false)
      return
    }
    const timer = setTimeout(() => act('SPREAD', clock()), 6000)
    return () => clearTimeout(timer)
  }, [autoSpread, ops.spreading.length, state.incidents, act, clock])

  function evacuateThreatened() {
    threatened.forEach((item, index) => setTimeout(() => act('EVACUATE', item.id), index * 450))
  }

  if (ops.spreading.length === 0 && threatened.length === 0) return null
  return (
    <section className="spread-panel">
      <div className="section-title">
        <h2><Flame size={20} aria-hidden /> Spreading danger</h2>
        <span className="tag">BFS layers</span>
      </div>
      <p>
        {ops.spreading.length} fire{ops.spreading.length === 1 ? '' : 's'} or flood{ops.spreading.length === 1 ? '' : 's'} can
        spread one road per step. Rings on the map show areas 1, 2 and 3 roads away.
      </p>
      <div className="button-row">
        <button className="button" disabled={ops.spreading.length === 0} onClick={() => act('SPREAD', clock())}>Spread one step</button>
        <button className="button" disabled={threatened.length === 0} onClick={evacuateThreatened}>
          <Footprints size={16} aria-hidden />Evacuate {threatened.length} area{threatened.length === 1 ? '' : 's'}
        </button>
      </div>
      <Toggle checked={autoSpread} onChange={setAutoSpread}>
        <b>Spread on its own</b><small>One step every 6 seconds</small>
      </Toggle>
    </section>
  )
}
