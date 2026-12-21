import type { FormTarget } from '../components/IncidentForm'
import type { Page } from '../components/Header'
import type { Command, Route, State } from '../engine/types'
import type { Simulator } from '../engine/useSimulator'
import type { Focus } from '../map/CityMap'

export interface PageProps {
  state: State
  /** Runs a command and shows its message to the user. */
  act: (...command: Command) => void
  ask: Simulator['ask']
  openForm: (target: FormTarget) => void
  /** Opens the map and flies to a place or a road. */
  focusOn: (target: Omit<Focus, 'n'>) => void
  goTo: (page: Page) => void
  /** Opens the map and draws a route with a title. */
  showRoute: (route: Route, title: string) => void
  /** Opens the map and highlights some roads. */
  highlightRoads: (roads: number[], title: string) => void
  notify: (ok: boolean, text: string) => void
  /** Current time as HH:MM. */
  clock: () => string
}
