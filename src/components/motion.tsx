// Animated controls. The "Reduce motion" setting turns the animations off.
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { flushSync } from 'react-dom'

// ---- Reduce motion setting ----

const MOTION_KEY = 'mehfooz-reduce-motion'
const listeners = new Set<() => void>()
let reduced = readReduced()

function readReduced() {
  const saved = localStorage.getItem(MOTION_KEY)
  return saved === null ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : saved === 'true'
}

function applyReduced() {
  document.documentElement.classList.toggle('reduce-motion', reduced)
}
applyReduced()

export function motionOff() {
  return reduced
}

export function setReducedMotion(value: boolean) {
  reduced = value
  localStorage.setItem(MOTION_KEY, String(value))
  applyReduced()
  listeners.forEach((listener) => listener())
}

export function useReducedMotion() {
  return useSyncExternalStore(
    (listener) => { listeners.add(listener); return () => listeners.delete(listener) },
    () => reduced,
  )
}

// ---- Theme wipe ----

/** Changes the theme with a circle that grows from the button. */
export function wipeTheme(origin: HTMLElement | null, change: () => void) {
  const start = (document as Document & { startViewTransition?: (update: () => void) => { ready: Promise<void> } })
    .startViewTransition
  if (!start || !origin || reduced) {
    change()
    return
  }
  const box = origin.getBoundingClientRect()
  const x = box.left + box.width / 2
  const y = box.top + box.height / 2
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
  const transition = start.call(document, () => flushSync(change))
  transition.ready.then(() => {
    document.documentElement.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
      { duration: 650, easing: 'cubic-bezier(0.6, 0, 0.3, 1)', pseudoElement: '::view-transition-new(root)' },
    )
  })
}

// ---- Number odometer ----

/** A number with rolling digits. */
export function Odometer({ value }: { value: number }) {
  const digits = String(value).split('')
  return (
    <span className="odometer">
      <span className="sr-only">{value}</span>
      {digits.map((digit, index) => (
        <span key={digits.length - index} className="odometer-digit" aria-hidden>
          <span style={{ transform: `translateY(${-Number(digit) * 10}%)` }}>
            {'0123456789'.split('').map((d) => <span key={d}>{d}</span>)}
          </span>
        </span>
      ))}
    </span>
  )
}

// ---- Hold to confirm ----

const HOLD_MS = 900

/** A button that must be held down, for actions that replace the whole city. */
export function HoldButton({ onConfirm, className = '', children, label }: {
  onConfirm: () => void; className?: string; children: ReactNode; label: string
}) {
  const [holding, setHolding] = useState(false)
  const [hint, setHint] = useState(false)
  const timer = useRef(0)
  const started = useRef(0)

  function begin() {
    setHolding(true)
    setHint(false)
    started.current = performance.now()
    timer.current = window.setTimeout(() => {
      setHolding(false)
      onConfirm()
    }, HOLD_MS)
  }

  function end() {
    if (!holding) return
    clearTimeout(timer.current)
    setHolding(false)
    if (performance.now() - started.current < 250) setHint(true)
  }

  useEffect(() => () => clearTimeout(timer.current), [])
  useEffect(() => {
    if (!hint) return
    const timeout = setTimeout(() => setHint(false), 1600)
    return () => clearTimeout(timeout)
  }, [hint])

  return (
    <button
      type="button"
      className={`hold ${holding ? 'holding' : ''} ${className}`}
      aria-label={`${label}. Hold to confirm`}
      style={{ '--hold': `${HOLD_MS}ms` } as React.CSSProperties}
      onPointerDown={(event) => { if (event.button === 0) begin() }}
      onPointerUp={end}
      onPointerLeave={end}
      onKeyDown={(event) => { if ((event.key === 'Enter' || event.key === ' ') && !event.repeat) { event.preventDefault(); begin() } }}
      onKeyUp={(event) => { if (event.key === 'Enter' || event.key === ' ') end() }}
      onContextMenu={(event) => event.preventDefault()}
    >
      <span className="hold-fill" aria-hidden />
      <span className="hold-label">{hint ? 'Hold to confirm' : children}</span>
    </button>
  )
}

// ---- Text decode ----

const SCRAMBLE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#/<>*'

/** Random letters that turn into the real text. */
export function DecodeText({ text, delay = 0 }: { text: string; delay?: number }) {
  const [shown, setShown] = useState(reduced ? text : '')
  useEffect(() => {
    if (reduced) {
      setShown(text)
      return
    }
    let frame = 0
    let tick = 0
    const begin = setTimeout(function step() {
      tick++
      const settled = Math.floor(tick / 2)
      setShown(text.split('').map((char, index) => {
        if (index < settled || char === ' ') return char
        return SCRAMBLE[Math.floor(Math.random() * SCRAMBLE.length)]
      }).join(''))
      if (settled < text.length) frame = window.setTimeout(step, 28)
    }, delay)
    return () => { clearTimeout(begin); clearTimeout(frame) }
  }, [text, delay])
  return <span aria-label={text}><span aria-hidden>{shown}</span></span>
}

// ---- Checkmark ----

export function CheckDraw({ size = 20 }: { size?: number }) {
  return (
    <svg className="check-draw" width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <circle cx="12" cy="12" r="10" />
      <path d="M7 12.5l3.2 3.2L17 9" />
    </svg>
  )
}

// ---- Gliding tab pill ----

/** Slides a pill behind the active tab. Its front edge moves faster, so it stretches. */
export function useGlidePill(active: string) {
  const bar = useRef<HTMLElement>(null)
  const pill = useRef<HTMLSpanElement>(null)
  const last = useRef<number | null>(null)

  useEffect(() => {
    function place(animate: boolean) {
      const button = bar.current?.querySelector<HTMLElement>('[aria-current]')
      if (!button || !pill.current) return
      const left = button.offsetLeft
      const right = bar.current!.clientWidth - left - button.offsetWidth
      const goingRight = last.current !== null && left > last.current
      const fast = '0.22s cubic-bezier(0.3, 0, 0.2, 1)'
      const slow = '0.42s cubic-bezier(0.5, 0, 0.2, 1) 0.06s'
      pill.current.style.transition = !animate || reduced ? 'none'
        : goingRight ? `right ${fast}, left ${slow}` : `left ${fast}, right ${slow}`
      pill.current.style.left = `${left}px`
      pill.current.style.right = `${right}px`
      pill.current.style.opacity = '1'
      last.current = left
    }
    place(last.current !== null)
    const onResize = () => place(false)
    window.addEventListener('resize', onResize)
    document.fonts?.ready.then(() => place(false))
    return () => window.removeEventListener('resize', onResize)
  }, [active])

  return { bar, pill }
}

// ---- Pop-up menu ----

/** A menu that closes on Escape or an outside click. */
export function PopMenu({ button, children, className = '', align = 'left', label }: {
  button: (props: { open: boolean; toggle: () => void }) => ReactNode
  children: (close: () => void) => ReactNode
  className?: string
  align?: 'left' | 'right'
  label: string
}) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    function onPointer(event: PointerEvent) {
      if (!box.current?.contains(event.target as Node)) setOpen(false)
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className={`pop ${className}`} ref={box}>
      {button({ open, toggle: () => setOpen(!open) })}
      {open && (
        <div className={`pop-menu ${align}`} role="group" aria-label={label}>
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  )
}

// ---- Toggle switch ----

export function Toggle({ checked, onChange, children }: {
  checked: boolean; onChange: (value: boolean) => void; children: ReactNode
}) {
  return (
    <label className="toggle">
      <input type="checkbox" role="switch" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span className="toggle-track" aria-hidden><span className="toggle-knob" /></span>
      <span className="toggle-text">{children}</span>
    </label>
  )
}
