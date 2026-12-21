import {
  BarChart3, Boxes, ChevronDown, CloudRain, Factory, GitFork, History, Keyboard, Map, Maximize2, Moon, Network,
  PhoneIncoming, Play, Redo2, Settings, Square, Sun, Terminal, Truck, TriangleAlert, Undo2, Volume2, VolumeX, Waves,
  type LucideIcon,
} from 'lucide-react'
import { useRef, useState } from 'react'
import { HoldButton, Odometer, PopMenu, setReducedMotion, Toggle, useGlidePill, useReducedMotion, wipeTheme } from './motion'
import { isMuted, setMuted } from '../utils/sounds'
import { setTheme, useTheme } from '../utils/theme'
import type { Command, State } from '../engine/types'

export type Page = 'map' | 'incidents' | 'dispatch' | 'resources' | 'analytics' | 'algorithms' | 'structures' | 'console'

/** Keys 1 to 8 open the pages in this order. */
export const pages: { id: Page; name: string; icon: LucideIcon }[] = [
  { id: 'map', name: 'Map', icon: Map },
  { id: 'incidents', name: 'Incidents', icon: TriangleAlert },
  { id: 'dispatch', name: 'Dispatch', icon: Truck },
  { id: 'resources', name: 'Resources', icon: Boxes },
  { id: 'analytics', name: 'Analytics', icon: BarChart3 },
  { id: 'algorithms', name: 'Algorithms', icon: GitFork },
  { id: 'structures', name: 'Structures', icon: Network },
  { id: 'console', name: 'Console', icon: Terminal },
]

const scenarios: { id: string; name: string; about: string; icon: LucideIcon }[] = [
  { id: 'EARTHQUAKE', name: 'Earthquake', about: '6 incidents, 5 roads down, NUST cut off', icon: Waves },
  { id: 'FLOOD', name: 'Flood', about: '5 incidents, Khanna Pul under water', icon: CloudRain },
  { id: 'FIRE', name: 'Factory fire', about: '4 incidents around I-10 and G-11', icon: Factory },
  { id: 'EMPTY', name: 'Empty city', about: 'No incidents, every road open', icon: Map },
]

/** Buttons that load a ready-made city. */
export function ScenarioList({ onLoad }: { onLoad: (id: string) => void }) {
  return (
    <div className="scenario-menu">
      <h4>Load a scenario</h4>
      <p className="muted">Hold a button to replace the current city.</p>
      {scenarios.map(({ id, name, about, icon: Icon }) => (
        <HoldButton key={id} label={`Load ${name}`} onConfirm={() => onLoad(id)}>
          <Icon size={20} aria-hidden />
          <span><b>{name}</b><small>{about}</small></span>
        </HoldButton>
      ))}
    </div>
  )
}

interface Props {
  page: Page
  onPage: (page: Page) => void
  state: State
  act: (...command: Command) => void
  auto: boolean
  onAuto: () => void
  callsOn: boolean
  onCalls: () => void
  present: boolean
  onPresent: () => void
  onHelp: () => void
  onReplay: () => void
  replaying: boolean
}

export default function Header(props: Props) {
  const { page, onPage, state, act, auto, onAuto } = props
  const waitingCalls = state.operations.calls.waiting.length
  const [muted, setMutedState] = useState(isMuted)
  const theme = useTheme()
  const reduceMotion = useReducedMotion()
  const themeButton = useRef<HTMLButtonElement>(null)
  const { bar, pill } = useGlidePill(page)

  const resolved = state.incidents.filter((incident) => incident.status === 'Resolved').length
  const progress = state.incidents.length ? resolved / state.incidents.length : 0

  function toggleSound(on: boolean) {
    setMuted(!on)
    setMutedState(!on)
  }

  function changeTheme() {
    wipeTheme(themeButton.current, () => setTheme(theme === 'dark' ? 'light' : 'dark'))
  }

  return (
    <header className="header">
      <h1>
        <img src="./icon.svg" alt="" width="34" height="34" />
        <span>MEHFOOZ <small>Right help, right route, right time</small></span>
      </h1>

      <nav aria-label="Pages" ref={bar}>
        <span className="nav-pill" ref={pill} aria-hidden />
        {pages.map(({ id, name, icon: Icon }, index) => (
          <button key={id} aria-current={page === id ? 'page' : undefined} title={`${name} (${index + 1})`} onClick={() => onPage(id)}>
            <Icon size={18} aria-hidden />
            <span>{name}</span>
            {id === 'dispatch' && state.queue.length > 0 && (
              <b className="count" title="Requests waiting"><Odometer value={state.queue.length} /></b>
            )}
            {id === 'dispatch' && waitingCalls > 0 && (
              <b className="count calls" title="Calls on hold"><PhoneIncoming size={11} aria-hidden />{waitingCalls}</b>
            )}
          </button>
        ))}
      </nav>

      <div className="header-tools">
        <button
          className={auto ? 'auto running' : 'auto'}
          aria-pressed={auto}
          aria-label={auto ? 'Stop auto respond' : 'Auto respond'}
          onClick={onAuto}
          style={{ '--done': progress } as React.CSSProperties}
          title={auto ? `${resolved} of ${state.incidents.length} incidents resolved` : 'Let the simulator respond on its own'}
        >
          <span className="progress-bar" aria-hidden />
          {auto ? <Square size={15} aria-hidden /> : <Play size={16} aria-hidden />}
          <span>{auto ? <><span className="wide-only">Stop · </span>{resolved}/{state.incidents.length}</> : <>Auto<span className="wide-only"> respond</span></>}</span>
        </button>

        <PopMenu
          label="Scenarios"
          className="wide-only"
          align="right"
          button={({ open, toggle }) => (
            <button className="menu-button" aria-expanded={open} onClick={toggle}>
              Scenario <ChevronDown size={16} aria-hidden />
            </button>
          )}
        >
          {(close) => <ScenarioList onLoad={(id) => { close(); act('SCENARIO', id) }} />}
        </PopMenu>

        <button
          className={props.replaying ? 'replay-button wide-only on' : 'replay-button wide-only'}
          aria-pressed={props.replaying}
          disabled={!props.replaying && state.operations.timeline.events.length < 2}
          title={props.replaying ? 'Leave the replay' : 'Replay: step back through what happened'}
          aria-label="Replay"
          onClick={props.onReplay}
        >
          <History size={18} />
        </button>
        <button
          disabled={state.undo.length === 0}
          title={state.undo.length ? `Undo: ${state.undo[0]} (Ctrl+Z)` : 'Nothing to undo'}
          aria-label="Undo"
          onClick={() => act('UNDO')}
        >
          <Undo2 size={18} />
        </button>
        <button
          className="wide-only"
          disabled={state.redo.length === 0}
          title={state.redo.length ? `Redo: ${state.redo[0]} (Ctrl+Y)` : 'Nothing to redo'}
          aria-label="Redo"
          onClick={() => act('REDO')}
        >
          <Redo2 size={18} />
        </button>
        <button
          ref={themeButton}
          className="theme-button"
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
          onClick={changeTheme}
        >
          {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </button>
        <PopMenu
          label="Settings"
          align="right"
          button={({ open, toggle }) => (
            <button aria-label="Settings" title="Settings" aria-expanded={open} onClick={toggle}>
              <Settings size={18} />
            </button>
          )}
        >
          {() => (
            <div className="layer-menu">
              <h4>Settings</h4>
              <Toggle checked={!muted} onChange={toggleSound}>
                <b>{muted ? <VolumeX size={15} aria-hidden /> : <Volume2 size={15} aria-hidden />} Sound effects</b>
                <small>Siren, alerts and clicks</small>
              </Toggle>
              <Toggle checked={reduceMotion} onChange={setReducedMotion}>
                <b>Reduce motion</b>
                <small>Turns off animations</small>
              </Toggle>
              <Toggle checked={theme === 'light'} onChange={() => changeTheme()}>
                <b>Light mode</b>
                <small>For bright rooms and projectors</small>
              </Toggle>
              <Toggle checked={props.callsOn} onChange={props.onCalls}>
                <b><PhoneIncoming size={15} aria-hidden /> Incoming calls</b>
                <small>A random caller every 15 seconds</small>
              </Toggle>
              <Toggle checked={props.present} onChange={props.onPresent}>
                <b><Maximize2 size={15} aria-hidden /> Presentation mode</b>
                <small>Full screen, bigger text (F)</small>
              </Toggle>
              <button className="menu-row" onClick={props.onHelp}>
                <Keyboard size={16} aria-hidden /> Keyboard shortcuts <kbd>?</kbd>
              </button>
            </div>
          )}
        </PopMenu>
      </div>
    </header>
  )
}
