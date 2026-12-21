// Icons and labels used on several pages.
import {
  Activity, Ambulance, Biohazard, Car, Flame, Hospital, MapPin, Mountain, ShieldCheck,
  Siren, TriangleAlert, Users, UserSearch, Waves, Wind, Zap, type LucideIcon,
} from 'lucide-react'
import type { Incident, LocationKind } from '../engine/types'

export const kindIcons: Record<LocationKind, LucideIcon> = {
  area: MapPin,
  safe: ShieldCheck,
  fire: Flame,
  hospital: Hospital,
  police: Siren,
}

export const kindNames: Record<LocationKind, string> = {
  area: 'City area',
  safe: 'Safe zone',
  fire: 'Fire station',
  hospital: 'Hospital',
  police: 'Police station',
}

const typeIcons: Record<string, LucideIcon> = {
  Earthquake: Activity,
  Flood: Waves,
  Landslide: Mountain,
  'Building Fire': Flame,
  'Gas Leak': Wind,
  'Electrical Fire': Zap,
  'Mass Injury': Ambulance,
  'Disease Outbreak': Biohazard,
  'Road Accident': Car,
  'Crowd Panic': Users,
  'Missing Person': UserSearch,
}

export function TypeIcon({ type, size = 18 }: { type: string; size?: number }) {
  const Icon = typeIcons[type] ?? TriangleAlert
  return <Icon size={size} aria-hidden />
}

export function Urgency({ incident }: { incident: Incident }) {
  return (
    <span className="urgency">
      <b className={`urgency-dot u${incident.urgency}`}>{incident.urgency}</b>
      {incident.urgencyName}
    </span>
  )
}
