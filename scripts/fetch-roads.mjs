// Gets the real shape and length of every road from OpenStreetMap data (OSRM).
// Run only when a place or road changes: node scripts/fetch-roads.mjs
// It writes src/map/roads.json and puts the distances into cpp/src/CityGraph.cpp.
import { readFileSync, writeFileSync } from 'node:fs'

const CITY_FILE = 'cpp/src/CityGraph.cpp'
let cityCode = readFileSync(CITY_FILE, 'utf8')

// Places are read from the C++ file, so they are written in one place only
const places = [...cityCode.matchAll(/addLocation\("(.+?)", \w+, ([\d.]+), ([\d.]+)\)/g)]
  .map(([, name, lat, lng]) => ({ name, lat: Number(lat), lng: Number(lng) }))
const roads = [...cityCode.matchAll(/addRoad\((\d+), (\d+), [\d.]+\)/g)]
  .map(([, from, to]) => [Number(from), Number(to)])

function metres(a, b) {
  const x = (a[0] - b[0]) * 92600
  const y = (a[1] - b[1]) * 111200
  return Math.hypot(x, y)
}

async function drive(a, b) {
  const url = `https://router.project-osrm.org/route/v1/driving/${a.lng},${a.lat};${b.lng},${b.lat}?overview=full&geometries=geojson`
  const { routes } = await (await fetch(url)).json()
  await new Promise((resolve) => setTimeout(resolve, 300))
  return { km: routes[0].distance / 1000, points: routes[0].geometry.coordinates }
}

const shapes = {}
for (const [from, to] of roads) {
  const a = places[from]
  const b = places[to]
  // One-way streets can force a detour, so keep the shorter of the two directions
  const there = await drive(a, b)
  const back = await drive(b, a)
  const shorter = there.km <= back.km ? there : { km: back.km, points: back.points.reverse() }

  // Drop points closer than 25 m to keep the file small
  const line = [[a.lng, a.lat]]
  for (const point of shorter.points) if (metres(point, line.at(-1)) > 25) line.push(point)
  line.push([b.lng, b.lat])
  shapes[`${from}-${to}`] = line.map((point) => point.map((value) => Number(value.toFixed(5))))

  const km = shorter.km.toFixed(1)
  const straight = metres([a.lng, a.lat], [b.lng, b.lat]) / 1000
  const passes = places.filter((place, index) =>
    index !== from && index !== to && line.some((point) => metres(point, [place.lng, place.lat]) < 350))
  const notes = [
    km > straight * 1.8 && 'long detour',
    passes.length > 0 && `passes ${passes.map((place) => place.name).join(', ')}`,
  ].filter(Boolean).join('; ')
  cityCode = cityCode.replace(new RegExp(`addRoad\\(${from}, ${to}, [\\d.]+\\)`), `addRoad(${from}, ${to}, ${km})`)
  console.log(`${a.name} - ${b.name}: ${km} km${notes && `  (CHECK: ${notes})`}`)
}
writeFileSync(CITY_FILE, cityCode)
writeFileSync('src/map/roads.json', JSON.stringify(shapes))
