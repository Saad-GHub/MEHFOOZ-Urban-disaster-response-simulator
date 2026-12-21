// Replay controls. Each step moves along the C++ doubly linked list.
import { History, Pause, Play, SkipBack, SkipForward, StepBack, StepForward, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { State } from '../engine/types'

export interface ReplayView {
  cursor: number
  total: number
  /** The city at that step. */
  state: State
  events: string[]
}

type Move = 'FIRST' | 'PREV' | 'NEXT' | 'LAST'

export default function ReplayBar({ replay, onMove, onClose }: {
  replay: ReplayView; onMove: (move: Move) => void; onClose: () => void
}) {
  const [playing, setPlaying] = useState(false)
  const atEnd = replay.cursor >= replay.total - 1

  useEffect(() => {
    if (!playing) return
    if (atEnd) {
      setPlaying(false)
      return
    }
    const timer = setTimeout(() => onMove('NEXT'), 1400)
    return () => clearTimeout(timer)
  }, [playing, atEnd, replay.cursor, onMove])

  return (
    <div className="replay-bar" role="region" aria-label="Replay">
      <span className="replay-title"><History size={18} aria-hidden /> Replay</span>
      <div className="replay-buttons">
        <button aria-label="First step" disabled={replay.cursor === 0} onClick={() => onMove('FIRST')}><SkipBack size={17} /></button>
        <button aria-label="Step back" disabled={replay.cursor === 0} onClick={() => onMove('PREV')}><StepBack size={17} /></button>
        <button className="play" aria-label={playing ? 'Pause' : 'Play'} onClick={() => {
          if (atEnd) onMove('FIRST')
          setPlaying(!playing)
        }}>
          {playing ? <Pause size={18} /> : <Play size={18} />}
        </button>
        <button aria-label="Step forward" disabled={atEnd} onClick={() => onMove('NEXT')}><StepForward size={17} /></button>
        <button aria-label="Last step" disabled={atEnd} onClick={() => onMove('LAST')}><SkipForward size={17} /></button>
      </div>
      <div className="replay-track">
        <span className="replay-step">Step {replay.cursor + 1} of {replay.total}</span>
        <span className="replay-event" aria-live="polite">{replay.events[replay.cursor]}</span>
        <span className="replay-line" aria-hidden><span style={{ width: `${((replay.cursor + 1) / replay.total) * 100}%` }} /></span>
      </div>
      <button className="button small" onClick={onClose}><X size={15} aria-hidden />Back to now</button>
    </div>
  )
}
