// Cheapest blocked roads to open so the city is connected again (Kruskal in C++).
import { Construction } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import type { RepairData } from '../engine/types'
import type { PageProps } from '../pages/PageProps'

interface Props extends Pick<PageProps, 'state' | 'act' | 'ask' | 'focusOn'> {
  /** Roads to light up on the map. */
  onShow: (roads: number[]) => void
}

export default function RepairPlan({ state, act, ask, focusOn, onShow }: Props) {
  const plan = useMemo(() => ask<RepairData>('REPAIR').data, [ask, state.roads])
  const [showPlan, setShowPlan] = useState(false)
  const [repairing, setRepairing] = useState<{ roads: number[]; done: number } | null>(null)

  useEffect(() => {
    if (!repairing) return
    if (repairing.done === repairing.roads.length) {
      const timer = setTimeout(() => { setRepairing(null); setShowPlan(false) }, 500)
      return () => clearTimeout(timer)
    }
    const timer = setTimeout(() => {
      act('ROAD', repairing.roads[repairing.done])
      setRepairing({ ...repairing, done: repairing.done + 1 })
    }, 550)
    return () => clearTimeout(timer)
  }, [repairing, act])

  const visible = showPlan || repairing !== null
  useEffect(() => onShow(visible ? plan.roads : []), [visible, plan, onShow])

  function roadName(id: number) {
    const road = state.roads[id]
    return `${state.locations[road.from].name} – ${state.locations[road.to].name}`
  }

  if (plan.partsBefore <= 1) return null
  return (
    <section className="repair-plan">
      <div className="section-title">
        <h2><Construction size={20} aria-hidden /> Repair plan</h2>
        <span className="tag">Kruskal + Union-Find</span>
      </div>
      <p>
        Blocked roads split the city into <b>{plan.partsBefore} pieces</b>.
        Opening {plan.roads.length === 1 ? 'this road' : `these ${plan.roads.length} roads`} ({plan.km} km)
        joins every place again with the least repair work.
      </p>
      <ol className="rows repair-roads">
        {plan.roads.map((id) => (
          <li key={id}>
            <div>
              <button className="link-button" onClick={() => focusOn({ type: 'road', id })}><b>{roadName(id)}</b></button>
              <span className="muted">{state.roads[id].km} km</span>
            </div>
          </li>
        ))}
      </ol>
      <div className="button-row">
        <button className="button" aria-pressed={showPlan} onClick={() => setShowPlan(!showPlan)}>
          {showPlan ? 'Hide on map' : 'Show on map'}
        </button>
        <button
          className={repairing ? 'button primary progress busy' : 'button primary progress'}
          disabled={repairing !== null}
          style={{ '--done': repairing ? repairing.done / repairing.roads.length : 0 } as React.CSSProperties}
          onClick={() => { setShowPlan(true); setRepairing({ roads: plan.roads, done: 0 }) }}
        >
          <span className="progress-bar" aria-hidden />
          <span>{repairing ? `Repairing ${repairing.done} of ${repairing.roads.length}` : 'Repair these roads'}</span>
        </button>
      </div>
    </section>
  )
}
