// Types of the JSON sent by the C++ engine (cpp/src/CommandRunner.cpp).

export type LocationKind = 'area' | 'safe' | 'fire' | 'hospital' | 'police'
export type Status = 'Reported' | 'Waiting' | 'Dispatched' | 'Resolved'

export interface Incident {
  /** Report number such as F1 or LS2 */
  id: string
  type: string
  location: number
  urgency: number
  urgencyName: string
  details: string
  time: string
  status: Status
  ticket: number
  station: number
}

export interface Location {
  id: number
  name: string
  kind: LocationKind
  lat: number
  lng: number
  freeTeams: number
  edges: { to: number; road: number }[]
}

export interface Road {
  id: number
  from: number
  to: number
  km: number
  blocked: boolean
}

export interface Route {
  found: boolean
  km: number
  path: number[]
  visited: number[]
}

export interface AvlNode {
  id: string
  height: number
  balance: number
  left: AvlNode | null
  right: AvlNode | null
}

export interface DisasterNode {
  name: string
  responder: LocationKind
  /** Number of the next report of this type */
  nextId: string
  children: DisasterNode[]
}

export interface State {
  incidents: Incident[]
  queue: string[]
  heap: string[]
  locations: Location[]
  roads: Road[]
  cutOff: number[]
  undo: string[]
  redo: string[]
  avl: AvlNode | null
  tree: DisasterNode
  /** Place numbers in each hash table bucket. */
  hash: number[][]
  operations: Operations
}

export interface StockItem { item: number; name: string; left: number; full: number; use: number }

export interface Call {
  id: number
  type: string
  location: number
  urgency: number
  details: string
  time: string
}

export interface Operations {
  people: number[]
  sheltered: number[]
  capacity: number[]
  stations: { place: number; items: StockItem[] }[]
  lowStock: { place: number; item: number; percent: number }[]
  calls: { slots: (Call | null)[]; waiting: Call[]; front: number; rear: number; capacity: number }
  /** Roads to the nearest spreading disaster, -1 = safe. */
  threat: number[]
  spreading: string[]
  basePlaces: number
  timeline: { events: string[]; cursor: number }
}

export interface TraceStep { visit: number; frontier: number[]; distance: number[] }
export interface TreeResult { roads: number[]; km: number; checks: number }
export interface SortResult { name: string; order: string[]; comparisons: number; swaps: number }
export interface TourData { incidents: string[]; path: number[]; km: number; unreachable: string[] }
export interface AllPairsData { distance: number[][]; next: number[][] }
export interface ReplayData { cursor: number; total: number; commands: string[] }

export interface Answer<T = unknown> {
  ok: boolean
  message: string
  data: T
  state: State
}

export interface SearchData {
  listSteps: number
  treePath: string[]
}

export interface PathsData {
  total: number
  routes: Route[]
}

export type Command = (string | number)[]

export interface RepairData {
  roads: number[]
  km: number
  partsBefore: number
  group: number[]
}
