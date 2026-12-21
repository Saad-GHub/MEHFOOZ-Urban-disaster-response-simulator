// Start screen shown while the map loads.
import { useEffect, useState } from 'react'
import { DecodeText, motionOff } from './motion'
import type { State } from '../engine/types'

const MIN_MS = 2300
const MAX_MS = 9000

export default function Splash({ ready, state }: { ready: boolean; state: State }) {
  const [minPassed, setMinPassed] = useState(motionOff())
  const [timedOut, setTimedOut] = useState(false)
  const [gone, setGone] = useState(false)
  const leaving = (ready && minPassed) || timedOut

  useEffect(() => {
    const min = setTimeout(() => setMinPassed(true), MIN_MS)
    const max = setTimeout(() => setTimedOut(true), MAX_MS)
    return () => { clearTimeout(min); clearTimeout(max) }
  }, [])

  useEffect(() => {
    if (!leaving) return
    const timer = setTimeout(() => setGone(true), motionOff() ? 0 : 900)
    return () => clearTimeout(timer)
  }, [leaving])

  if (gone) return null

  const lines = [
    'C++ engine compiled to WebAssembly: loaded',
    `Graph: ${state.locations.length} places, ${state.roads.length} roads in linked adjacency lists`,
    `Linked list: ${state.incidents.length} incidents, AVL index built`,
    `Hash table: ${state.locations.length} place names in ${state.hash.length} buckets`,
    ready ? '3D map of Islamabad: ready' : 'Loading the 3D map of Islamabad…',
  ]

  return (
    <div className={leaving ? 'splash leaving' : 'splash'} aria-hidden={leaving}>
      <div className="splash-box">
        <div className="splash-logo" aria-hidden />
        <p className="splash-kicker">Data Structures Lab · IST Islamabad</p>
        <h1><DecodeText text="MEHFOOZ" delay={150} /></h1>
        <p className="splash-sub"><DecodeText text="Right help, right route, right time" delay={450} /></p>
        <p className="splash-title">Urban Disaster Response &amp; Evacuation Simulator</p>
        <ul className="splash-lines">
          {lines.map((line, index) => (
            <li key={index} style={{ animationDelay: `${0.7 + index * 0.28}s` }} className={index === 4 && !ready ? 'waiting' : ''}>
              {line}
            </li>
          ))}
        </ul>
        <div className="splash-skeleton" aria-hidden>
          <span /><span /><span />
        </div>
      </div>
    </div>
  )
}
