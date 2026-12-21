// Map colours and layers. The map data comes from OpenFreeMap (OpenStreetMap)
// and the heights from AWS Terrain Tiles. Both are free and need no API key.
import type { ExpressionSpecification, LayerSpecification, StyleSpecification } from 'maplibre-gl'
import shapes from './roads.json'
import type { Incident, Location, Road } from '../engine/types'

export type Theme = 'dark' | 'light'
export type Line = [number, number][]

export interface MapLayers {
  terrain: boolean
  buildings: boolean
  heatmap: boolean
  distances: boolean
  grid: boolean
}

const roadShapes = shapes as unknown as Record<string, Line>
let placeCoords: Line = []

/** Saves the place positions, used to draw roads built in the editor. */
export function rememberPlaces(places: Location[]) {
  placeCoords = places.map((place) => [place.lng, place.lat])
}

/** Street shape between two neighbouring places. */
export function roadShape(from: number, to: number): Line {
  const shape = roadShapes[`${from}-${to}`] ?? roadShapes[`${to}-${from}`]?.slice().reverse()
  // Roads built in the editor are drawn as straight lines
  return shape ?? [placeCoords[from] ?? [73, 33.7], placeCoords[to] ?? [73, 33.7]]
}

/** Several routes, each with its own colour. */
export function compareData(routes: { path: number[]; color: string; offset: number }[]) {
  return {
    type: 'FeatureCollection' as const,
    features: routes.map((route) => ({
      ...lineData(routeShape(route.path)),
      properties: { color: route.color, offset: route.offset },
    })),
  }
}

/** Joins the street shapes of a whole route. */
export function routeShape(path: number[]): Line {
  return path.slice(1).flatMap((place, index) => roadShape(path[index], place))
}

export function lineData(line: Line) {
  return { type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: line } }
}

export function roadData(roads: Road[], repair: number[] = []) {
  return {
    type: 'FeatureCollection' as const,
    features: roads.map((road) => ({
      ...lineData(roadShape(road.from, road.to)),
      id: road.id,
      properties: { blocked: road.blocked, repair: repair.includes(road.id), km: `${road.km} km` },
    })),
  }
}

/** Active incidents for the danger heatmap. */
export function dangerData(incidents: Incident[], locations: Location[]) {
  return {
    type: 'FeatureCollection' as const,
    features: incidents
      .filter((incident) => incident.status !== 'Resolved')
      .map((incident) => ({
        type: 'Feature' as const,
        properties: { urgency: incident.urgency },
        geometry: {
          type: 'Point' as const,
          coordinates: [locations[incident.location].lng, locations[incident.location].lat],
        },
      })),
  }
}

function gridData() {
  const features = []
  for (let lng = 72.96; lng <= 73.24; lng += 0.02) {
    features.push(lineData([[lng, 33.48], [lng, 33.78]]))
  }
  for (let lat = 33.48; lat <= 33.78; lat += 0.02) {
    features.push(lineData([[72.96, lat], [73.24, lat]]))
  }
  return { type: 'FeatureCollection' as const, features }
}

// ---- Colours ----

const palettes = {
  dark: {
    land: '#0b1a22', landHigh: '#10252e', park: '#0f2c2a', wood: '#0e2a28', water: '#0b3a52',
    waterLine: '#1a5f80', residential: '#0e212a', road: '#1b3a46', roadMajor: '#25566a', roadTop: '#3a7f96',
    building: '#16343f', buildingTop: '#3e7b8a', shadow: '#02080c', highlight: '#3fd0c9', label: '#78a6b0',
    halo: '#0b1a22', grid: '#1d4a5a', open: '#5ff0d8', route: '#46b4ff', sky: '#0a1d29', horizon: '#173f52',
  },
  light: {
    land: '#eef1ec', landHigh: '#e4e9e2', park: '#d4e6cc', wood: '#c7ddbf', water: '#a8d3e6',
    waterLine: '#7fbcd6', residential: '#e8ebe6', road: '#ffffff', roadMajor: '#fde3b5', roadTop: '#f4b860',
    building: '#d9dcd6', buildingTop: '#c4c9c2', shadow: '#5d6b5c', highlight: '#ffffff', label: '#5a6b66',
    halo: '#f4f6f2', grid: '#b9c9c4', open: '#0f8f78', route: '#1c74d9', sky: '#bfe0f2', horizon: '#eef4f6',
  },
}

const zoomed = (far: number, near: number): ExpressionSpecification =>
  ['interpolate', ['exponential', 1.6], ['zoom'], 10, far, 16, near]

function baseLayers(theme: Theme): LayerSpecification[] {
  const c = palettes[theme]
  const roadClass = (classes: string[]): ExpressionSpecification =>
    ['match', ['get', 'class'], classes, true, false]
  const majorRoads = ['motorway', 'trunk', 'primary']
  const midRoads = ['secondary', 'tertiary']
  const minorRoads = ['minor', 'service', 'track']

  return [
    { id: 'land', type: 'background', paint: { 'background-color': c.land } },
    { id: 'residential', type: 'fill', source: 'osm', 'source-layer': 'landuse',
      filter: ['in', ['get', 'class'], ['literal', ['residential', 'suburb', 'neighbourhood']]],
      paint: { 'fill-color': c.residential } },
    { id: 'wood', type: 'fill', source: 'osm', 'source-layer': 'landcover',
      filter: ['in', ['get', 'class'], ['literal', ['wood', 'forest', 'grass', 'scrub']]],
      paint: { 'fill-color': c.wood, 'fill-opacity': 0.9 } },
    { id: 'park', type: 'fill', source: 'osm', 'source-layer': 'park', paint: { 'fill-color': c.park } },
    { id: 'hillshade', type: 'hillshade', source: 'hills',
      paint: {
        'hillshade-shadow-color': c.shadow,
        'hillshade-highlight-color': c.highlight,
        'hillshade-accent-color': c.landHigh,
        'hillshade-exaggeration': theme === 'dark' ? 0.75 : 0.55,
      } },
    { id: 'water', type: 'fill', source: 'osm', 'source-layer': 'water', paint: { 'fill-color': c.water } },
    { id: 'water-edge', type: 'line', source: 'osm', 'source-layer': 'water',
      paint: { 'line-color': c.waterLine, 'line-width': 1.2 } },
    { id: 'rivers', type: 'line', source: 'osm', 'source-layer': 'waterway',
      paint: { 'line-color': c.waterLine, 'line-width': zoomed(0.8, 4) } },
    { id: 'grid', type: 'line', source: 'grid',
      paint: { 'line-color': c.grid, 'line-width': 1, 'line-opacity': theme === 'dark' ? 0.55 : 0.45, 'line-dasharray': [2, 3] } },
    { id: 'roads-minor', type: 'line', source: 'osm', 'source-layer': 'transportation', minzoom: 12.5,
      filter: roadClass(minorRoads), layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': c.road, 'line-width': zoomed(0.5, 5) } },
    { id: 'roads-mid', type: 'line', source: 'osm', 'source-layer': 'transportation',
      filter: roadClass(midRoads), layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': c.road, 'line-width': zoomed(0.8, 9) } },
    { id: 'roads-major', type: 'line', source: 'osm', 'source-layer': 'transportation',
      filter: roadClass(majorRoads), layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': c.roadMajor, 'line-width': zoomed(1.4, 14) } },
    { id: 'roads-major-top', type: 'line', source: 'osm', 'source-layer': 'transportation',
      filter: roadClass(['motorway', 'trunk']), layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': c.roadTop, 'line-width': zoomed(0.5, 4), 'line-opacity': 0.8 } },
    { id: 'buildings', type: 'fill-extrusion', source: 'osm', 'source-layer': 'building', minzoom: 12.5,
      paint: {
        'fill-extrusion-color': ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 5], 0, c.building, 40, c.buildingTop],
        'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 12.5, 0, 14, ['coalesce', ['get', 'render_height'], 5]],
        'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
        'fill-extrusion-opacity': 0.88,
      } },
    { id: 'area-names', type: 'symbol', source: 'osm', 'source-layer': 'place', minzoom: 11.5,
      filter: ['in', ['get', 'class'], ['literal', ['suburb', 'neighbourhood', 'quarter']]],
      layout: {
        'text-field': ['upcase', ['coalesce', ['get', 'name:en'], ['get', 'name:latin'], ['get', 'name']]],
        'text-font': ['Noto Sans Regular'], 'text-size': 11, 'text-letter-spacing': 0.2, 'text-max-width': 8,
      },
      paint: { 'text-color': c.label, 'text-halo-color': c.halo, 'text-halo-width': 1.5, 'text-opacity': 0.8 } },
    { id: 'road-names', type: 'symbol', source: 'osm', 'source-layer': 'transportation_name', minzoom: 13.5,
      layout: {
        'symbol-placement': 'line', 'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name:latin'], ['get', 'name']],
        'text-font': ['Noto Sans Regular'], 'text-size': 11,
      },
      paint: { 'text-color': c.label, 'text-halo-color': c.halo, 'text-halo-width': 1.5 } },
  ]
}

function cityLayers(theme: Theme): LayerSpecification[] {
  const c = palettes[theme]
  const round = { 'line-cap': 'round', 'line-join': 'round' } as const
  const blocked: ExpressionSpecification = ['==', ['get', 'blocked'], true]
  const open: ExpressionSpecification = ['!=', ['get', 'blocked'], true]
  const hovered: ExpressionSpecification = ['case', ['boolean', ['feature-state', 'hover'], false], 1, 0.8]
  const width = (far: number, near: number): ExpressionSpecification =>
    ['interpolate', ['linear'], ['zoom'], 10, far, 15, near]

  return [
    { id: 'danger', type: 'heatmap', source: 'danger',
      paint: {
        'heatmap-weight': ['/', ['get', 'urgency'], 5],
        'heatmap-intensity': 1.1,
        'heatmap-radius': ['interpolate', ['exponential', 2], ['zoom'], 9, 30, 14, 260],
        'heatmap-opacity': theme === 'dark' ? 0.55 : 0.45,
        'heatmap-color': ['interpolate', ['linear'], ['heatmap-density'],
          0, 'rgba(0,0,0,0)', 0.25, 'rgba(255,190,60,0.45)', 0.55, 'rgba(255,110,40,0.75)', 1, 'rgba(230,30,60,0.95)'],
      } },
    { id: 'city-open-glow', type: 'line', source: 'city-roads', filter: open, layout: round,
      paint: { 'line-color': c.open, 'line-width': width(6, 20), 'line-blur': width(5, 16), 'line-opacity': theme === 'dark' ? 0.35 : 0.2 } },
    { id: 'city-open', type: 'line', source: 'city-roads', filter: open, layout: round,
      paint: { 'line-color': c.open, 'line-width': width(2.2, 6.5), 'line-opacity': hovered } },
    { id: 'city-blocked-glow', type: 'line', source: 'city-roads', filter: blocked, layout: round,
      paint: { 'line-color': '#ff4a33', 'line-width': width(10, 26), 'line-blur': width(8, 18), 'line-opacity': 0.5 } },
    { id: 'city-blocked', type: 'line', source: 'city-roads', filter: blocked,
      paint: { 'line-color': '#ff4f3a', 'line-width': width(3.5, 8), 'line-dasharray': [1.4, 1] } },
    { id: 'city-repair-glow', type: 'line', source: 'city-roads', filter: ['==', ['get', 'repair'], true], layout: round,
      paint: { 'line-color': '#ffc233', 'line-width': width(14, 34), 'line-blur': width(8, 16), 'line-opacity': 0.75 } },
    { id: 'city-repair', type: 'line', source: 'city-roads', filter: ['==', ['get', 'repair'], true], layout: round,
      paint: { 'line-color': '#ffd15c', 'line-width': width(3, 7) } },
    { id: 'compare', type: 'line', source: 'compare', layout: round,
      paint: { 'line-color': ['get', 'color'], 'line-width': width(4, 8), 'line-offset': ['get', 'offset'], 'line-opacity': 0.95 } },
    { id: 'focus-road', type: 'line', source: 'focus', layout: round,
      paint: { 'line-color': '#ffffff', 'line-width': width(10, 22), 'line-blur': 6, 'line-opacity': ['interpolate', ['linear'], ['zoom'], 10, 0.6, 15, 0.8] } },
    { id: 'route-glow', type: 'line', source: 'route', layout: round,
      paint: { 'line-color': c.route, 'line-width': width(16, 34), 'line-blur': width(12, 22), 'line-opacity': 0.7 } },
    { id: 'route-line', type: 'line', source: 'route', layout: round,
      paint: { 'line-color': c.route, 'line-width': width(6, 13) } },
    { id: 'route-flow', type: 'line', source: 'route',
      paint: { 'line-color': '#ffffff', 'line-width': width(2.5, 5), 'line-dasharray': [0, 4, 3] } },
    { id: 'city-km', type: 'symbol', source: 'city-roads', minzoom: 11,
      layout: {
        'symbol-placement': 'line-center', 'text-field': ['get', 'km'], 'text-font': ['Noto Sans Bold'],
        'text-size': 12, 'text-allow-overlap': false,
      },
      paint: { 'text-color': theme === 'dark' ? '#d8fff7' : '#0b4a3f', 'text-halo-color': c.halo, 'text-halo-width': 2 } },
    { id: 'city-hit', type: 'line', source: 'city-roads', layout: round,
      paint: { 'line-color': '#000', 'line-opacity': 0, 'line-width': 22 } },
  ]
}

/** Map layers controlled by each switch in the Layers menu. */
export const layerSwitches: Record<Exclude<keyof MapLayers, 'terrain'>, string[]> = {
  buildings: ['buildings'],
  heatmap: ['danger'],
  distances: ['city-km'],
  grid: ['grid'],
}

const empty = { type: 'geojson' as const, data: { type: 'FeatureCollection' as const, features: [] } }

export function buildStyle(theme: Theme, roads: Road[], layers: MapLayers, repair: number[] = []): StyleSpecification {
  const c = palettes[theme]
  const terrain = {
    type: 'raster-dem' as const,
    tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
    encoding: 'terrarium' as const,
    tileSize: 256,
    maxzoom: 14,
    attribution: '<a href="https://registry.opendata.aws/terrain-tiles/">Terrain Tiles</a>',
  }
  const style: StyleSpecification = {
    version: 8,
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: {
      osm: { type: 'vector', url: 'https://tiles.openfreemap.org/planet',
        attribution: '<a href="https://openfreemap.org">OpenFreeMap</a> © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' },
      hills: terrain,
      ground: terrain,
      grid: { type: 'geojson', data: gridData() },
      'city-roads': { type: 'geojson', data: roadData(roads, repair) },
      route: empty,
      danger: empty,
      compare: empty,
      focus: empty,
    },
    sky: {
      'sky-color': c.sky, 'horizon-color': c.horizon, 'fog-color': c.land,
      'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.5, 'fog-ground-blend': 0.75, 'atmosphere-blend': 0.6,
    },
    layers: [...baseLayers(theme), ...cityLayers(theme)],
  }
  if (layers.terrain) style.terrain = { source: 'ground', exaggeration: 1.6 }
  for (const [name, ids] of Object.entries(layerSwitches)) {
    if (layers[name as keyof MapLayers]) continue
    for (const layer of style.layers) if (ids.includes(layer.id)) layer.layout = { ...layer.layout, visibility: 'none' }
  }
  return style
}
