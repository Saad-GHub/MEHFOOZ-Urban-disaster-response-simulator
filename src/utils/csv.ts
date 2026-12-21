// Saves the incidents as a CSV file.
import type { State } from '../engine/types'

const cell = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`

export function downloadIncidents(state: State) {
  const header = ['ID', 'Type', 'Place', 'Urgency', 'Level', 'Status', 'Station', 'Time', 'Details']
  const rows = state.incidents.map((incident) => [
    incident.id, incident.type, state.locations[incident.location].name, incident.urgency, incident.urgencyName,
    incident.status, incident.station >= 0 ? state.locations[incident.station].name : '', incident.time, incident.details,
  ])
  const text = [header, ...rows].map((row) => row.map(cell).join(',')).join('\r\n')
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' }))
  link.download = `incidents-${new Date().toISOString().slice(0, 10)}.csv`
  link.click()
  URL.revokeObjectURL(link.href)
}
