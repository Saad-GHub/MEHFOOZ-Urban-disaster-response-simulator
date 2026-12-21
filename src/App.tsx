import { useCallback, useEffect, useRef, useState } from 'react'
import Header, { pages, type Page } from './components/Header'
import HelpOverlay from './components/HelpOverlay'
import IncidentForm, { type FormTarget } from './components/IncidentForm'
import MobileNav from './components/MobileNav'
import ReplayBar, { type ReplayView } from './components/ReplayBar'
import Splash from './components/Splash'
import Toast, { type Notice } from './components/Toast'
import { delayAfter, nextCommand } from './engine/autoRespond'
import { randomCall } from './engine/calls'
import { loadEngine, type Engine } from './engine/engine'
import type { Answer, Command, ReplayData, Route, State } from './engine/types'
import { useSimulator } from './engine/useSimulator'
import type { Focus } from './map/CityMap'
import AlgorithmsPage from './pages/AlgorithmsPage'
import AnalyticsPage from './pages/AnalyticsPage'
import ConsolePage from './pages/ConsolePage'
import DispatchPage from './pages/DispatchPage'
import IncidentsPage from './pages/IncidentsPage'
import MapPage, { type ShownRoute } from './pages/MapPage'
import type { PageProps } from './pages/PageProps'
import ResourcesPage from './pages/ResourcesPage'
import StructuresPage from './pages/StructuresPage'
import { sounds } from './utils/sounds'
import { useTheme } from './utils/theme'

let nextNoticeId = 1
const CALL_EVERY_MS = 15000

const clock = () => new Date().toTimeString().slice(0, 5)

export default function App({ engine, initialState }: { engine: Engine; initialState: State }) {
  const simulator = useSimulator(engine, initialState)
  const { state, run, ask } = simulator
  const theme = useTheme()
  const [page, setPage] = useState<Page>('map')
  const [notices, setNotices] = useState<Notice[]>([])
  const [mapReady, setMapReady] = useState(false)
  const [formTarget, setFormTarget] = useState<FormTarget | null>(null)
  const [shown, setShown] = useState<ShownRoute | null>(null)
  const [focus, setFocus] = useState<Focus | null>(null)
  const [highlight, setHighlight] = useState<{ roads: number[]; title: string } | null>(null)
  const [auto, setAuto] = useState(false)
  const [callsOn, setCallsOn] = useState(false)
  const [help, setHelp] = useState(false)
  const [present, setPresent] = useState(false)
  const [replay, setReplay] = useState<ReplayView | null>(null)
  const replayEngine = useRef<Engine | null>(null)
  const lastAuto = useRef<{ command: Command | null; failed: boolean }>({ command: null, failed: false })

  // Only the newest four messages are kept
  const setNotice = useCallback((notice: Omit<Notice, 'id'>) => {
    setNotices((list) => [...list, { ...notice, id: nextNoticeId++ }].slice(-4))
  }, [])
  const notify = useCallback((ok: boolean, text: string) => {
    setNotice({ ok, text })
    if (ok) sounds.done()
    else sounds.problem()
  }, [setNotice])

  const show = useCallback((command: Command, answer: Answer<Route | null>) => {
    const isDispatch = command[0] === 'DISPATCH'
    setNotice({ ok: answer.ok, text: answer.message, showMap: answer.ok && isDispatch })
    if (answer.ok && isDispatch && answer.data) setShown({ route: answer.data, title: answer.message, isTeam: true })
    else if (answer.ok && ['ROAD', 'SCENARIO', 'UNDO', 'REDO', 'RESOLVE'].includes(String(command[0]))) setShown(null)
    if (!answer.ok) sounds.problem()
    else if (isDispatch) sounds.siren()
    else sounds.done()
  }, [setNotice])

  const act = useCallback((...command: Command) => {
    if (replay) {
      notify(false, 'The replay shows the past. Leave the replay to make changes.')
      return
    }
    setAuto(false)
    show(command, run<Route | null>(...command))
  }, [run, show, replay, notify])

  const focusOn = useCallback((target: Omit<Focus, 'n'>) => {
    setPage('map')
    setFocus({ ...target, n: Date.now() })
  }, [])
  const showRoute = useCallback((route: Route, title: string) => {
    setPage('map')
    setShown({ route, title, isTeam: false })
  }, [])
  const highlightRoads = useCallback((roads: number[], title: string) => {
    setPage('map')
    setHighlight({ roads, title })
  }, [])

  function toggleAuto() {
    lastAuto.current = { command: null, failed: false }
    if (!auto) setPage('map')
    setAuto(!auto)
  }

  // Auto respond: run one command, wait, then the next one
  const [tick, setTick] = useState(0)
  useEffect(() => {
    if (!auto || replay) return
    const timer = setTimeout(() => {
      const command = nextCommand(state, lastAuto.current.failed)
      if (!command) {
        setAuto(false)
        setShown(null)
        const cleared = state.incidents.length > 0
        setNotice({ ok: cleared, text: cleared ? 'All clear. Every incident is resolved.' : 'There are no incidents to respond to.' })
        return
      }
      const answer = run<Route | null>(...command)
      // If no team is free, the next step resolves a job first
      if (answer.ok) show(command, answer)
      lastAuto.current = { command: answer.ok ? command : null, failed: !answer.ok }
      setTick((value) => value + 1)
    }, delayAfter(lastAuto.current.command))
    return () => clearTimeout(timer)
  }, [auto, tick, state, run, show, setNotice, replay])

  // Incoming emergency calls
  const latestState = useRef(state)
  latestState.current = state
  useEffect(() => {
    if (!callsOn || replay) return
    const ring = () => {
      const answer = run(...randomCall(latestState.current, clock()))
      if (answer.ok) sounds.ring()
      setNotice({ ok: answer.ok, text: answer.message })
    }
    const timer = setInterval(ring, CALL_EVERY_MS)
    return () => clearInterval(timer)
  }, [callsOn, run, setNotice, replay])

  function toggleCalls() {
    if (!callsOn) {
      const answer = run(...randomCall(state, clock()))
      if (answer.ok) sounds.ring()
      setNotice({ ok: answer.ok, text: answer.ok ? `Phone lines open. ${answer.message}` : answer.message })
    }
    setCallsOn(!callsOn)
  }

  // ---- Replay ----

  async function moveReplay(direction: 'FIRST' | 'PREV' | 'NEXT' | 'LAST') {
    const answer = ask<ReplayData>('REPLAY', direction)
    if (answer.data.total === 0) return
    replayEngine.current ??= await loadEngine()
    // A second engine runs the commands up to the chosen step
    const past = replayEngine.current
    past(['SCENARIO', 'EMPTY'])
    for (const line of answer.data.commands) past(line.split('|'))
    setPage('map')
    setAuto(false)
    setReplay({
      cursor: answer.data.cursor,
      total: answer.data.total,
      state: past<null>(['STATE']).state,
      events: state.operations.timeline.events,
    })
  }

  function closeReplay() {
    ask('REPLAY', 'LAST')
    setReplay(null)
  }

  // ---- Keyboard and presentation mode ----

  const togglePresent = useCallback(() => {
    const next = !document.documentElement.classList.contains('present')
    document.documentElement.classList.toggle('present', next)
    setPresent(next)
    if (next) document.documentElement.requestFullscreen?.().catch(() => {})
    else if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
  }, [])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target instanceof Element ? event.target : null
      const typing = target?.closest('input, textarea, select, dialog, [contenteditable]')
      const key = event.key.toLowerCase()
      if ((event.ctrlKey || event.metaKey) && key === 'k') {
        event.preventDefault()
        setPage('map')
        setTimeout(() => window.dispatchEvent(new Event('open-place-search')), 50)
        return
      }
      if (typing) return
      if (event.ctrlKey || event.metaKey) {
        if (key !== 'z' && key !== 'y') return
        event.preventDefault()
        act(key === 'y' || event.shiftKey ? 'REDO' : 'UNDO')
        return
      }
      if (event.altKey) return
      if (event.key === '?') setHelp((open) => !open)
      else if (event.key === 'Escape') setHelp(false)
      else if (key === 'f') togglePresent()
      else if (/^[1-9]$/.test(event.key) && pages[Number(event.key) - 1]) setPage(pages[Number(event.key) - 1].id)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [act, togglePresent])

  useEffect(() => {
    const onExit = () => {
      if (!document.fullscreenElement && document.documentElement.classList.contains('present')) {
        document.documentElement.classList.remove('present')
        setPresent(false)
      }
    }
    document.addEventListener('fullscreenchange', onExit)
    return () => document.removeEventListener('fullscreenchange', onExit)
  }, [])

  const pageProps: PageProps = {
    state: replay?.state ?? state, act, ask, openForm: setFormTarget, focusOn, goTo: setPage, showRoute, highlightRoads, notify, clock,
  }

  return (
    <div className={replay ? 'app replaying' : 'app'}>
      <Header
        page={page}
        onPage={setPage}
        state={state}
        act={act}
        auto={auto}
        onAuto={toggleAuto}
        callsOn={callsOn}
        onCalls={toggleCalls}
        present={present}
        onPresent={togglePresent}
        onHelp={() => setHelp(true)}
        onReplay={() => (replay ? closeReplay() : moveReplay('PREV'))}
        replaying={replay !== null}
      />
      <main>
        {/* The map stays loaded behind the other pages */}
        <div className="map-layer" inert={page !== 'map'}>
          <MapPage
            {...pageProps}
            theme={theme}
            shown={replay ? null : shown}
            clearShown={() => setShown(null)}
            onMapReady={() => setMapReady(true)}
            focus={focus}
            highlight={highlight}
            clearHighlight={() => setHighlight(null)}
          />
        </div>
        {page !== 'map' && (
          <div className="sheet" key={page}>
            {page === 'incidents' && <IncidentsPage {...pageProps} />}
            {page === 'dispatch' && <DispatchPage {...pageProps} callsOn={callsOn} onCalls={toggleCalls} />}
            {page === 'resources' && <ResourcesPage {...pageProps} />}
            {page === 'analytics' && <AnalyticsPage {...pageProps} />}
            {page === 'algorithms' && <AlgorithmsPage {...pageProps} />}
            {page === 'structures' && <StructuresPage {...pageProps} />}
            {page === 'console' && <ConsolePage {...pageProps} log={simulator.log} record={simulator.record} />}
          </div>
        )}
      </main>

      <MobileNav page={page} onPage={setPage} state={state} act={act} onReplay={() => (replay ? closeReplay() : moveReplay('PREV'))} />

      {replay && <ReplayBar replay={replay} onMove={moveReplay} onClose={closeReplay} />}

      {formTarget && (
        <IncidentForm
          target={formTarget}
          state={state}
          run={run}
          onSaved={(message) => {
            setFormTarget(null)
            setNotice({ ok: true, text: message })
            sounds.done()
          }}
          onClose={() => setFormTarget(null)}
        />
      )}
      {help && <HelpOverlay onClose={() => setHelp(false)} />}
      <Toast
        notices={notices}
        onShowMap={page === 'map' ? undefined : () => setPage('map')}
        onClose={(id) => setNotices((list) => list.filter((notice) => notice.id !== id))}
      />
      <Splash ready={mapReady} state={state} />
    </div>
  )
}
