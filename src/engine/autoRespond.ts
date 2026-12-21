// Auto respond: picks the next command until every incident is resolved.
import type { Command, State } from './types'

/** Returns the next command, or null when everything is resolved. */
export function nextCommand(state: State, lastDispatchFailed: boolean): Command | null {
  const reported = state.incidents.find((incident) => incident.status === 'Reported')
  if (reported) return ['REQUEST', reported.id]

  if (state.heap.length > 0 && !lastDispatchFailed) return ['DISPATCH', 'URGENT']

  // Resolve a job to free its team
  const working = state.incidents.find((incident) => incident.status === 'Dispatched')
  if (working) return ['RESOLVE', working.id]
  if (state.heap.length === 0) return null

  // The place is cut off: open a road, starting with one beside it
  const urgent = state.incidents.find((incident) => incident.id === state.heap[0])!
  const blocked = state.roads.filter((road) => road.blocked)
  const repair = blocked.find((road) => road.from === urgent.location || road.to === urgent.location) ?? blocked[0]
  return repair ? ['ROAD', repair.id] : null
}

/** Pause before the next command, in milliseconds. */
export function delayAfter(command: Command | null) {
  if (command?.[0] === 'DISPATCH') return 5200
  if (command?.[0] === 'ROAD') return 1800
  return 1100
}
