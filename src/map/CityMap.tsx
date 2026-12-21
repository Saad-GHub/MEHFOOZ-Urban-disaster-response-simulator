// 3D map of Islamabad (MapLibre) with the roads and places of the C++ graph.
import { Construction, Layers, Maximize } from 'lucide-react'
import { LngLatBounds, Map, NavigationControl, Popup, setWorkerUrl, type GeoJSONSource } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { useEffect, useRef, useState } from 'react'
import { motionOff, PopMenu, Toggle } from '../components/motion'
import type { Location, State } from '../engine/types'
import MapMenu, { type ContextAction } from './MapMenu'
import {
  buildStyle, compareData, dangerData, layerSwitches, lineData, rememberPlaces, roadData, roadShape, routeShape,
  type Line, type MapLayers, type Theme,
} from './mapStyle'
import { cardLines, MapMarker, Pin, Vehicle } from './markers'

setWorkerUrl(workerUrl)

// Dash patterns that make the route look like it moves
const flowFrames = [
  [0, 4, 3], [0.5, 4, 2.5], [1, 4, 2], [1.5, 4, 1.5], [2, 4, 1], [2.5, 4, 0.5], [3, 4, 0],
  [0, 0.5, 3, 3.5], [0, 1, 3, 3], [0, 1.5, 3, 2.5], [0, 2, 3, 2], [0, 2.5, 3, 1.5], [0, 3, 3, 1], [0, 3.5, 3, 0.5],
]

/** Space taken by the panels over the map. */
function mapPadding(map: Map) {
  const wide = map.getContainer().clientWidth > 860
  return wide ? { top: 170, bottom: 190, left: 90, right: 460 } : { top: 120, bottom: 60, left: 45, right: 45 }
}

function showCity(map: Map, places: Location[], duration = 1600) {
  const bounds = new LngLatBounds()
  for (const place of places) bounds.extend([place.lng, place.lat])
  const camera = map.cameraForBounds(bounds, { bearing: 50, padding: mapPadding(map) })
  if (!camera) return
  // A tilted view leaves space at the edges, so zoom in a little
  map.easeTo({ ...camera, zoom: (camera.zoom ?? 10) + 0.55, pitch: 40, duration: motionOff() ? 0 : duration })
}

/** Where the map should fly. A new n repeats the flight. */
export interface Focus {
  type: 'place' | 'road'
  id: number
  n: number
}

const LAYERS_KEY = 'mehfooz-map-layers'
const defaultLayers: MapLayers = { terrain: true, buildings: true, heatmap: true, distances: true, grid: true }

function savedLayers(): MapLayers {
  try {
    return { ...defaultLayers, ...JSON.parse(localStorage.getItem(LAYERS_KEY) ?? '{}') }
  } catch {
    return defaultLayers
  }
}

const layerNames: { id: keyof MapLayers; name: string; about: string }[] = [
  { id: 'terrain', name: '3D hills', about: 'Real height of the Margalla Hills' },
  { id: 'buildings', name: 'Buildings', about: 'Shown when you zoom in' },
  { id: 'heatmap', name: 'Danger heatmap', about: 'Glows around active incidents' },
  { id: 'distances', name: 'Road distances', about: 'Kilometres on every road' },
  { id: 'grid', name: 'Grid', about: 'Operations room grid lines' },
]

interface Props {
  state: State
  theme: Theme
  selected: number
  onSelect: (location: number) => void
  onToggleRoad: (road: number) => void
  /** Places searched so far, in order. */
  visited: number[]
  path: number[]
  isTeamRoute: boolean
  /** Roads to highlight. */
  repair: number[]
  /** Called when the map is drawn for the first time. */
  onReady?: () => void
  focus: Focus | null
  /** Routes drawn side by side. */
  compare: { path: number[]; color: string; offset: number }[]
  onContext: (action: ContextAction, place: number, at: [number, number]) => void
}

interface Menu { x: number; y: number; place: number; at: [number, number] }

export default function CityMap(props: Props) {
  const { state, theme, selected, visited, path, isTeamRoute, repair } = props
  const container = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<Map | null>(null)
  const [layers, setLayers] = useState(savedLayers)
  const [styleVersion, setStyleVersion] = useState(0)
  const [failed, setFailed] = useState(false)
  const [isFar, setIsFar] = useState(true)
  const [menu, setMenu] = useState<Menu | null>(null)
  rememberPlaces(state.locations)

  // Map events are added once, so they read the newest props from here
  const latest = useRef({ ...props, layers })
  latest.current = { ...props, layers }

  const pathKey = path.join('-')
  const [line, setLine] = useState<Line>([])
  useEffect(() => setLine(path.length > 1 ? routeShape(path) : []), [pathKey])

  // Create the map
  useEffect(() => {
    if (!container.current) return
    const { state: first, theme: firstTheme, layers: firstLayers } = latest.current
    let view: Map
    try {
      view = new Map({
        container: container.current, style: buildStyle(firstTheme, first.roads, firstLayers),
        center: [73.09, 33.65], zoom: 9, pitch: 0, maxPitch: 75, attributionControl: { compact: true },
      })
    } catch (error) {
      console.error(error)
      setFailed(true)
      latest.current.onReady?.()
      return
    }
    view.addControl(new NavigationControl({ visualizePitch: true }), 'bottom-left')
    view.on('zoom', () => setIsFar(view.getZoom() < 12))
    view.on('style.load', () => setStyleVersion((version) => version + 1))
    view.once('style.load', () => showCity(view, latest.current.state.locations, 3200))
    view.once('idle', () => latest.current.onReady?.())
    view.on('error', (event) => console.warn('Map:', event.error?.message))

    const tip = new Popup({ closeButton: false, closeOnClick: false, className: 'road-tip', offset: 12 })
    let hovered: number | null = null
    function hover(id: number | null) {
      if (hovered === id) return
      if (hovered !== null) view.setFeatureState({ source: 'city-roads', id: hovered }, { hover: false })
      if (id !== null) view.setFeatureState({ source: 'city-roads', id }, { hover: true })
      hovered = id
    }
    view.on('mousemove', 'city-hit', (event) => {
      const id = event.features?.[0].id as number
      const { roads, locations } = latest.current.state
      const road = roads[id]
      hover(id)
      view.getCanvas().style.cursor = 'pointer'
      tip.setLngLat(event.lngLat)
        .setText(`${locations[road.from].name} – ${locations[road.to].name}, ${road.km} km. Click to ${road.blocked ? 'open' : 'block'}.`)
        .addTo(view)
    })
    view.on('mouseleave', 'city-hit', () => {
      hover(null)
      view.getCanvas().style.cursor = ''
      tip.remove()
    })
    // Right click opens a menu for the nearest place
    view.on('contextmenu', (event) => {
      event.preventDefault()
      const { locations } = latest.current.state
      let nearest = 0
      let best = Infinity
      for (const place of locations) {
        const point = view.project([place.lng, place.lat])
        const distance = Math.hypot(point.x - event.point.x, point.y - event.point.y)
        if (distance < best) { best = distance; nearest = place.id }
      }
      setMenu({ x: event.point.x, y: event.point.y, place: nearest, at: [event.lngLat.lng, event.lngLat.lat] })
    })
    view.on('movestart', () => setMenu(null))
    view.on('click', () => setMenu(null))

    view.on('click', 'city-hit', (event) => {
      // Ignore clicks on pins
      if (event.originalEvent.target !== view.getCanvas()) return
      tip.remove()
      latest.current.onToggleRoad(event.features?.[0].id as number)
    })
    setMap(view)
    return () => view.remove()
  }, [])

  // A new theme needs a new style; the effects below fill in the data again
  const firstTheme = useRef(true)
  useEffect(() => {
    if (firstTheme.current) { firstTheme.current = false; return }
    const { state: now, layers: nowLayers, repair: nowRepair } = latest.current
    map?.setStyle(buildStyle(theme, now.roads, nowLayers, nowRepair), { diff: false })
  }, [map, theme])

  // Update roads, danger areas and route from the C++ state
  useEffect(() => {
    map?.getSource<GeoJSONSource>('city-roads')?.setData(roadData(state.roads, repair))
  }, [map, state.roads, repair, styleVersion])

  useEffect(() => {
    map?.getSource<GeoJSONSource>('danger')?.setData(dangerData(state.incidents, state.locations))
  }, [map, state.incidents, state.locations, styleVersion])

  useEffect(() => {
    map?.getSource<GeoJSONSource>('route')?.setData(
      line.length > 1 ? lineData(line) : { type: 'FeatureCollection', features: [] },
    )
    if (!map || line.length === 0 || motionOff()) return
    let frame = 0
    const timer = setInterval(() => {
      if (!map.getLayer('route-flow')) return
      frame = (frame + 1) % flowFrames.length
      map.setPaintProperty('route-flow', 'line-dasharray', flowFrames[frame])
    }, 70)
    return () => clearInterval(timer)
  }, [map, line, styleVersion])

  // Fly to a new route
  useEffect(() => {
    if (!map || line.length === 0) return
    const bounds = new LngLatBounds()
    for (const point of line) bounds.extend(point)
    map.fitBounds(bounds, {
      bearing: map.getBearing(), pitch: 50, maxZoom: 14.5, padding: mapPadding(map), duration: motionOff() ? 0 : 1500,
    })
  }, [map, line])

  // Fly to a chosen place or road
  const { focus } = props
  useEffect(() => {
    if (!map || !focus) return
    const duration = motionOff() ? 0 : 1400
    if (focus.type === 'place') {
      const place = state.locations[focus.id]
      if (!place) return
      map.flyTo({ center: [place.lng, place.lat], zoom: Math.max(map.getZoom(), 13.6), pitch: 50, duration, padding: mapPadding(map) })
      return
    }
    const road = state.roads[focus.id]
    if (!road) return
    const shape = roadShape(road.from, road.to)
    const bounds = new LngLatBounds()
    for (const point of shape) bounds.extend(point)
    map.fitBounds(bounds, { padding: mapPadding(map), maxZoom: 15, pitch: 50, bearing: map.getBearing(), duration })
    map.getSource<GeoJSONSource>('focus')?.setData(lineData(shape))
    const timer = setTimeout(() => map.getSource<GeoJSONSource>('focus')?.setData({ type: 'FeatureCollection', features: [] }), 4500)
    return () => clearTimeout(timer)
  }, [map, focus])

  const compareKey = JSON.stringify(props.compare)
  useEffect(() => {
    map?.getSource<GeoJSONSource>('compare')?.setData(compareData(props.compare))
  }, [map, compareKey, styleVersion])

  function changeLayer(id: keyof MapLayers, on: boolean) {
    const next = { ...layers, [id]: on }
    setLayers(next)
    localStorage.setItem(LAYERS_KEY, JSON.stringify(next))
    if (!map) return
    if (id === 'terrain') {
      map.setTerrain(on ? { source: 'ground', exaggeration: 1.6 } : null)
      return
    }
    for (const layer of layerSwitches[id]) {
      if (map.getLayer(layer)) map.setLayoutProperty(layer, 'visibility', on ? 'visible' : 'none')
    }
  }

  const active = state.incidents.filter((incident) => incident.status !== 'Resolved')

  return (
    <div className={`city-map ${isFar ? 'far' : ''}`}>
      <div ref={container} className="map-canvas" />
      <div className="map-vignette" aria-hidden />
      {failed && (
        <p className="map-failed">
          The 3D map needs WebGL. Turn on hardware acceleration in your browser settings, then reload.
        </p>
      )}

      {map && (
        <>
          {state.locations.map((place) => {
            const here = active.filter((incident) => incident.location === place.id)
            return (
              <MapMarker
                key={place.id}
                map={map}
                at={[place.lng, place.lat]}
                zIndex={selected === place.id ? 10 : here.length > 0 ? 8 : place.kind === 'area' ? 3 : 5}
              >
                <Pin
                  place={place}
                  incidents={here}
                  threat={state.operations.threat[place.id] ?? -1}
                  card={cardLines(state, place, here)}
                  isSelected={selected === place.id}
                  isCutOff={state.cutOff.includes(place.id)}
                  visitNumber={visited.indexOf(place.id) + 1}
                  onPress={() => props.onSelect(place.id)}
                />
              </MapMarker>
            )
          })}
          {state.roads.filter((road) => road.blocked).map((road) => {
            const shape = roadShape(road.from, road.to)
            const name = `${state.locations[road.from].name} to ${state.locations[road.to].name}`
            return (
              <MapMarker key={`road-${road.id}`} map={map} at={shape[Math.floor(shape.length / 2)]} zIndex={4}>
                <button
                  className={repair.includes(road.id) ? 'road-block repair' : 'road-block'}
                  title={`Open road ${name}`}
                  aria-label={`Open road ${name}`}
                  onClick={() => props.onToggleRoad(road.id)}
                >
                  <Construction size={15} />
                </button>
              </MapMarker>
            )
          })}
          {line.length > 1 && (
            <Vehicle
              map={map}
              line={line}
              kind={isTeamRoute ? state.locations[path[0]]?.kind ?? 'fire' : 'safe'}
              repeat={!isTeamRoute}
            />
          )}
          {menu && (
            <MapMenu
              x={menu.x}
              y={menu.y}
              place={state.locations[menu.place]}
              onChoose={(action) => { setMenu(null); props.onContext(action, menu.place, menu.at) }}
            />
          )}
          <div className="map-buttons">
            <button onClick={() => showCity(map, state.locations)}><Maximize size={17} aria-hidden />Whole city</button>
            <PopMenu
              label="Map layers"
              className="up"
              button={({ open, toggle }) => (
                <button aria-expanded={open} onClick={toggle}><Layers size={17} aria-hidden />Layers</button>
              )}
            >
              {() => (
                <div className="layer-menu">
                  <h4>Map layers</h4>
                  {layerNames.map((layer) => (
                    <Toggle key={layer.id} checked={layers[layer.id]} onChange={(on) => changeLayer(layer.id, on)}>
                      <b>{layer.name}</b>
                      <small>{layer.about}</small>
                    </Toggle>
                  ))}
                </div>
              )}
            </PopMenu>
          </div>
        </>
      )}
    </div>
  )
}
