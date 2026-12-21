// Incoming emergency calls: accept or reject the first one in line.
import { MapPin, Phone, PhoneIncoming, PhoneOff } from 'lucide-react'
import type { State } from '../engine/types'
import type { PageProps } from '../pages/PageProps'
import { TypeIcon } from './icons'
import { Toggle } from './motion'

/** Draws the circular queue as a ring. */
function CallRing({ state }: { state: State }) {
  const { slots, front, rear, capacity, waiting } = state.operations.calls
  const size = 168
  const middle = size / 2
  return (
    <svg className="call-ring" viewBox={`0 0 ${size} ${size}`} role="img"
      aria-label={`Circular queue: ${waiting.length} of ${capacity} slots used, front at slot ${front}, rear at slot ${rear}`}>
      <circle cx={middle} cy={middle} r={56} className="ring-track" />
      {slots.map((call, index) => {
        const angle = (index / capacity) * Math.PI * 2 - Math.PI / 2
        const x = middle + Math.cos(angle) * 56
        const y = middle + Math.sin(angle) * 56
        const isFront = waiting.length > 0 && index === front
        const isRear = waiting.length > 0 && index === rear
        return (
          <g key={index} className={call ? `slot used u${call.urgency}` : 'slot'}>
            <circle cx={x} cy={y} r={17} />
            <text x={x} y={y + 4} textAnchor="middle">{call ? call.id : index}</text>
            {(isFront || isRear) && (
              <text className="slot-tag" x={middle + Math.cos(angle) * 84} y={middle + Math.sin(angle) * 84 + 4} textAnchor="middle">
                {isFront && isRear ? 'F/R' : isFront ? 'front' : 'rear'}
              </text>
            )}
          </g>
        )
      })}
      <text x={middle} y={middle - 2} textAnchor="middle" className="ring-count">{waiting.length}/{capacity}</text>
      <text x={middle} y={middle + 14} textAnchor="middle" className="ring-label">on hold</text>
    </svg>
  )
}

export default function CallsPanel({ state, act, focusOn, clock, callsOn, onCalls }: PageProps & { callsOn: boolean; onCalls: () => void }) {
  const { waiting, capacity } = state.operations.calls
  const call = waiting[0]
  return (
    <section className="panel calls-panel">
      <div className="section-title">
        <h3><PhoneIncoming size={19} aria-hidden /> Incoming calls</h3>
        <span className="tag">Circular queue, {capacity} lines</span>
      </div>
      <div className="calls-layout">
        <CallRing state={state} />
        <div>
          {call ? (
            <div className="call-card">
              <span className="muted">Call {call.id} at {call.time}, first in line</span>
              <b><TypeIcon type={call.type} /> {call.type}</b>
              <span>{state.locations[call.location]?.name}: {call.details}</span>
              <span className="urgency"><b className={`urgency-dot u${call.urgency}`}>{call.urgency}</b>Caller says urgency {call.urgency}</span>
              <div className="button-row">
                <button className="button primary small" onClick={() => act('ANSWER', 'ACCEPT', clock())}><Phone size={15} aria-hidden />Accept</button>
                <button className="button small" onClick={() => act('ANSWER', 'REJECT')}><PhoneOff size={15} aria-hidden />Reject</button>
                <button className="icon-button" aria-label="Show caller's place on the map" title="Show on map"
                  onClick={() => focusOn({ type: 'place', id: call.location })}><MapPin size={16} /></button>
              </div>
            </div>
          ) : <p className="empty">No calls on hold.</p>}
          {waiting.length > 1 && (
            <ol className="call-list">
              {waiting.slice(1).map((item) => (
                <li key={item.id}><TypeIcon type={item.type} size={15} /> {item.type}, {state.locations[item.location]?.name}</li>
              ))}
            </ol>
          )}
          <Toggle checked={callsOn} onChange={onCalls}>
            <b>Phones ringing</b><small>A random caller every 15 seconds. When all {capacity} lines are full, callers get a busy tone.</small>
          </Toggle>
        </div>
      </div>
    </section>
  )
}
