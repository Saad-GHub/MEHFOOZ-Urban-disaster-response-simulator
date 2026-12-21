// Bottom menu for phones. "More" opens the other pages, scenarios, replay and redo.
import { History, Menu, Redo2, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { Command, State } from '../engine/types'
import { pages, ScenarioList, type Page } from './Header'
import { useGlidePill } from './motion'

const mainPages = pages.slice(0, 4)
const morePages = pages.slice(4)

interface Props {
  page: Page
  onPage: (page: Page) => void
  state: State
  act: (...command: Command) => void
  onReplay: () => void
}

export default function MobileNav({ page, onPage, state, act, onReplay }: Props) {
  const [open, setOpen] = useState(false)
  const inMore = morePages.some((item) => item.id === page)
  const { bar, pill } = useGlidePill(page)

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false) }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  function go(id: Page) {
    setOpen(false)
    onPage(id)
  }

  return (
    <div className="mobile-nav">
      {open && (
        <>
          <div className="more-backdrop" onClick={() => setOpen(false)} />
          <div className="more-sheet" role="dialog" aria-label="More">
            <div className="section-title">
              <h3>More</h3>
              <button className="icon-button" aria-label="Close menu" onClick={() => setOpen(false)}><X size={20} /></button>
            </div>
            <div className="more-grid">
              {morePages.map(({ id, name, icon: Icon }) => (
                <button key={id} className="more-tile" aria-current={page === id ? 'page' : undefined} onClick={() => go(id)}>
                  <Icon size={20} aria-hidden />{name}
                </button>
              ))}
              <button
                className="more-tile"
                disabled={state.operations.timeline.events.length < 2}
                onClick={() => { setOpen(false); onReplay() }}
              >
                <History size={20} aria-hidden />Replay
              </button>
              <button className="more-tile" disabled={state.redo.length === 0} onClick={() => act('REDO')}>
                <Redo2 size={20} aria-hidden />Redo
              </button>
            </div>
            <ScenarioList onLoad={(id) => { setOpen(false); act('SCENARIO', id) }} />
          </div>
        </>
      )}

      <nav className="bottom-bar" aria-label="Main pages" ref={bar}>
        <span className="nav-pill" ref={pill} aria-hidden />
        {mainPages.map(({ id, name, icon: Icon }) => (
          <button key={id} aria-current={page === id ? 'page' : undefined} onClick={() => go(id)}>
            <Icon size={20} aria-hidden />
            <span>{name}</span>
            {id === 'dispatch' && state.queue.length > 0 && <b className="count">{state.queue.length}</b>}
          </button>
        ))}
        <button aria-current={inMore ? 'true' : undefined} aria-expanded={open} onClick={() => setOpen(!open)}>
          <Menu size={20} aria-hidden />
          <span>More</span>
        </button>
      </nav>
    </div>
  )
}
