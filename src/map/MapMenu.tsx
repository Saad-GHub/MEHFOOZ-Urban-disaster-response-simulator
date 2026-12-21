// Right-click menu of the map.
import { MapPinPlus, Maximize, Plus, Route as RouteIcon, Users, type LucideIcon } from 'lucide-react'
import type { Location } from '../engine/types'

export type ContextAction = 'report' | 'route' | 'select' | 'evacuate' | 'add-place'

export default function MapMenu({ x, y, place, onChoose }: {
  x: number; y: number; place: Location; onChoose: (action: ContextAction) => void
}) {
  const items: { action: ContextAction; text: string; icon: LucideIcon }[] = [
    { action: 'select', text: 'Select this place', icon: Maximize },
    { action: 'report', text: 'Report incident here', icon: Plus },
    { action: 'route', text: 'Find route to safety', icon: RouteIcon },
    { action: 'evacuate', text: 'Evacuate people', icon: Users },
    { action: 'add-place', text: 'Add a new place here', icon: MapPinPlus },
  ]

  return (
    <div className="map-menu" style={{ left: x, top: y }} role="menu" onContextMenu={(event) => event.preventDefault()}>
      <h4>{place.name}</h4>
      {items.filter((item) => item.action !== 'evacuate' || place.kind === 'area').map(({ action, text, icon: Icon }) => (
        <button key={action} role="menuitem" onClick={() => onChoose(action)}>
          <Icon size={16} aria-hidden />{text}
        </button>
      ))}
    </div>
  )
}
