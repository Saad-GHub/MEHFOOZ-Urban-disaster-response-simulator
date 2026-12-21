// Random emergency calls. They are made here and not in C++,
// so running the saved commands again always gives the same city.
import type { Command, State } from './types'

const calls: { type: string; details: string[] }[] = [
  { type: 'Building Fire', details: ['Smoke from a shop roof', 'Flat on fire, family on balcony', 'Kitchen fire spreading'] },
  { type: 'Road Accident', details: ['Bus and car crash', 'Bike rider hurt', 'Truck overturned'] },
  { type: 'Mass Injury', details: ['Wall collapsed on people', 'Stampede at a market'] },
  { type: 'Flood', details: ['Water entering houses', 'Car stuck in a flooded underpass'] },
  { type: 'Gas Leak', details: ['Strong gas smell in a lane', 'Cylinder leaking in a hotel'] },
  { type: 'Electrical Fire', details: ['Transformer sparking', 'Wires burning on a pole'] },
  { type: 'Crowd Panic', details: ['Crowd pushing at a gate', 'Fight near a rally'] },
  { type: 'Missing Person', details: ['Child lost in a park', 'Old man missing since morning'] },
  { type: 'Landslide', details: ['Rocks on the road', 'Hillside slipping near houses'] },
]

const pick = <T,>(items: T[]) => items[Math.floor(Math.random() * items.length)]

export function randomCall(state: State, time: string): Command {
  const call = pick(calls)
  const areas = state.locations.filter((place) => place.kind === 'area')
  const urgency = 1 + Math.floor(Math.random() * 5)
  return ['CALL', call.type, pick(areas).id, urgency, pick(call.details), time]
}
