// Message stack. Hovering opens it and pauses the timers.
import { TriangleAlert, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { CheckDraw } from './motion'

export interface Notice {
  id: number
  ok: boolean
  text: string
  showMap?: boolean
}

interface Props {
  notices: Notice[]
  onShowMap?: () => void
  onClose: (id: number) => void
}

function ToastItem({ notice, depth, paused, onShowMap, onClose }: {
  notice: Notice; depth: number; paused: boolean; onShowMap?: () => void; onClose: () => void
}) {
  useEffect(() => {
    if (paused) return
    const timer = setTimeout(onClose, 6000)
    return () => clearTimeout(timer)
  }, [paused])

  return (
    <div
      className={notice.ok ? 'toast' : 'toast toast-error'}
      style={{ '--depth': depth } as React.CSSProperties}
      aria-hidden={depth > 0 && !paused ? true : undefined}
    >
      {notice.ok ? <CheckDraw /> : <TriangleAlert size={18} aria-hidden />}
      <span>{notice.text}</span>
      {notice.showMap && onShowMap && (
        <button className="toast-link" onClick={onShowMap}>Show route</button>
      )}
      <button className="toast-close" aria-label="Close message" onClick={onClose}>
        <X size={16} />
      </button>
    </div>
  )
}

export default function Toast({ notices, onShowMap, onClose }: Props) {
  const [hovered, setHovered] = useState(false)
  useEffect(() => { if (notices.length === 0) setHovered(false) }, [notices.length])

  return (
    <div
      className={hovered ? 'toast-area open' : 'toast-area'}
      role="status"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{ '--count': notices.length } as React.CSSProperties}
    >
      {notices.map((notice, index) => (
        <ToastItem
          key={notice.id}
          notice={notice}
          depth={notices.length - 1 - index}
          paused={hovered}
          onShowMap={onShowMap}
          onClose={() => onClose(notice.id)}
        />
      ))}
    </div>
  )
}
