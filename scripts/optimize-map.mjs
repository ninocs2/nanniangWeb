import { readFile, writeFile, unlink } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const mapDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'map')
const levels = [
  { input: '中国_省.geojson', output: '中国_省_gcj.min', tolerance: 0.0025 },
  { input: '中国_市.geojson', output: '中国_市_gcj.min', tolerance: 0.0015 },
  { input: 'County.geojson', output: 'County_gcj.min', tolerance: 0.001 }
]

const PI = Math.PI
const EARTH_A = 6378245.0
const EARTH_EE = 0.00669342162296594323

function outOfChina(lng, lat) {
  return lng < 72.004 || lng > 137.8347 || lat < 0.8293 || lat > 55.8271
}

function transformLat(x, y) {
  let value = -100.0 + 2.0 * x + 3.0 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x))
  value += (20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0 / 3.0
  value += (20.0 * Math.sin(y * PI) + 40.0 * Math.sin(y / 3.0 * PI)) * 2.0 / 3.0
  value += (160.0 * Math.sin(y / 12.0 * PI) + 320 * Math.sin(y * PI / 30.0)) * 2.0 / 3.0
  return value
}

function transformLng(x, y) {
  let value = 300.0 + x + 2.0 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x))
  value += (20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0 / 3.0
  value += (20.0 * Math.sin(x * PI) + 40.0 * Math.sin(x / 3.0 * PI)) * 2.0 / 3.0
  value += (150.0 * Math.sin(x / 12.0 * PI) + 300.0 * Math.sin(x / 30.0 * PI)) * 2.0 / 3.0
  return value
}

function wgs84ToGcj02(lng, lat) {
  if (!Number.isFinite(lng) || !Number.isFinite(lat) || outOfChina(lng, lat)) return [lng, lat]
  let dLat = transformLat(lng - 105.0, lat - 35.0)
  let dLng = transformLng(lng - 105.0, lat - 35.0)
  const radLat = lat / 180.0 * PI
  let magic = Math.sin(radLat)
  magic = 1 - EARTH_EE * magic * magic
  const sqrtMagic = Math.sqrt(magic)
  dLat = (dLat * 180.0) / ((EARTH_A * (1 - EARTH_EE)) / (magic * sqrtMagic) * PI)
  dLng = (dLng * 180.0) / (EARTH_A / sqrtMagic * Math.cos(radLat) * PI)
  return [lng + dLng, lat + dLat]
}

function convertGeometry(geometry) {
  if (geometry?.type === 'MultiPolygon') {
    geometry.coordinates = geometry.coordinates.map(polygon =>
      polygon.map(ring => ring.map(([lng, lat]) => wgs84ToGcj02(lng, lat)))
    )
  } else if (geometry?.type === 'MultiLineString') {
    geometry.coordinates = geometry.coordinates.map(line =>
      line.map(([lng, lat]) => wgs84ToGcj02(lng, lat))
    )
  }
}

function sqSegDist(point, start, end) {
  let x = start[0]
  let y = start[1]
  let dx = end[0] - x
  let dy = end[1] - y
  if (dx !== 0 || dy !== 0) {
    const t = ((point[0] - x) * dx + (point[1] - y) * dy) / (dx * dx + dy * dy)
    if (t > 1) {
      x = end[0]
      y = end[1]
    } else if (t > 0) {
      x += dx * t
      y += dy * t
    }
  }
  dx = point[0] - x
  dy = point[1] - y
  return dx * dx + dy * dy
}

function simplify(points, tolerance) {
  if (points.length <= 4) return points
  const sqTolerance = tolerance * tolerance
  const keep = new Uint8Array(points.length)
  keep[0] = 1
  keep[points.length - 1] = 1
  const stack = [[0, points.length - 1]]
  while (stack.length) {
    const [first, last] = stack.pop()
    let maxDistance = 0
    let index = -1
    for (let i = first + 1; i < last; i++) {
      const distance = sqSegDist(points[i], points[first], points[last])
      if (distance > maxDistance) {
        maxDistance = distance
        index = i
      }
    }
    if (maxDistance > sqTolerance && index !== -1) {
      keep[index] = 1
      stack.push([first, index], [index, last])
    }
  }
  const result = []
  for (let i = 0; i < points.length; i++) {
    if (keep[i]) result.push(points[i])
  }
  return result
}

function cleanRing(ring, tolerance) {
  if (!Array.isArray(ring) || ring.length < 3) return ring
  const closed = ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1]
  const open = closed ? ring.slice(0, -1) : ring
  const cleaned = []
  for (const point of open) {
    const lng = Number(Number(point[0]).toFixed(4))
    const lat = Number(Number(point[1]).toFixed(4))
    if (!Number.isFinite(lng) || !Number.isFinite(lat)) continue
    const previous = cleaned[cleaned.length - 1]
    if (!previous || previous[0] !== lng || previous[1] !== lat) cleaned.push([lng, lat])
  }
  if (cleaned.length < 3) return ring
  const simplified = simplify(cleaned, tolerance)
  if (simplified.length < 3) return ring
  return [...simplified, simplified[0]]
}

function ringArea(ring) {
  let area = 0
  for (let index = 0, previous = ring.length - 1; index < ring.length; previous = index++) {
    area += ring[previous][0] * ring[index][1] - ring[index][0] * ring[previous][1]
  }
  return area / 2
}

function featureCenter(feature) {
  if (feature.geometry?.type !== 'MultiPolygon') return null
  let bestRing = null
  let bestArea = 0
  for (const polygon of feature.geometry.coordinates) {
    const ring = polygon?.[0]
    if (!ring || ring.length < 3) continue
    const area = Math.abs(ringArea(ring))
    if (area > bestArea) {
      bestArea = area
      bestRing = ring
    }
  }
  if (!bestRing) return null
  let twiceArea = 0
  let centerX = 0
  let centerY = 0
  for (let index = 0, previous = bestRing.length - 1; index < bestRing.length; previous = index++) {
    const a = bestRing[previous]
    const b = bestRing[index]
    const factor = a[0] * b[1] - b[0] * a[1]
    twiceArea += factor
    centerX += (a[0] + b[0]) * factor
    centerY += (a[1] + b[1]) * factor
  }
  if (Math.abs(twiceArea) > 1e-12) {
    return [centerX / (3 * twiceArea), centerY / (3 * twiceArea)]
  }
  let west = Infinity
  let east = -Infinity
  let south = Infinity
  let north = -Infinity
  for (const [lng, lat] of bestRing) {
    west = Math.min(west, lng)
    east = Math.max(east, lng)
    south = Math.min(south, lat)
    north = Math.max(north, lat)
  }
  return Number.isFinite(west) ? [(west + east) / 2, (south + north) / 2] : null
}

const heatPoints = []
for (const level of levels) {
  const source = JSON.parse(await readFile(join(mapDir, level.input), 'utf8'))
  for (const feature of source.features ?? []) {
    const geometry = feature.geometry
    convertGeometry(geometry)
    if (geometry?.type === 'MultiPolygon') {
      const polygons = geometry.coordinates
        .map(polygon => polygon
          .map((ring, index) => cleanRing(ring, index === 0 ? level.tolerance : level.tolerance * 0.6))
          .filter(ring => ring.length >= 4))
        .filter(polygon => polygon.length && polygon[0].length >= 4)
      geometry.coordinates = polygons
    } else if (geometry?.type === 'MultiLineString') {
      geometry.coordinates = geometry.coordinates.map(line => cleanRing(line, level.tolerance))
    }
    if (level.input === 'County.geojson' && feature.properties?.gb) {
      const center = featureCenter(feature)
      if (center) heatPoints.push([String(feature.properties.gb).replace(/^156/, ''), Number(center[0].toFixed(4)), Number(center[1].toFixed(4))])
    }
  }
  const output = JSON.stringify(source)
  const gzip = gzipSync(Buffer.from(output), { level: 9 })
  await writeFile(join(mapDir, `${level.output}.json`), output)
  await writeFile(join(mapDir, `${level.output}.bin`), gzip)
  await unlink(join(mapDir, `${level.output}.json.gz`)).catch(() => {})
  console.log(`${level.output}: json=${output.length} gzip=${gzip.length}`)
}

const heatSource = JSON.stringify(heatPoints)
const heatGzip = gzipSync(Buffer.from(heatSource), { level: 9 })
await writeFile(join(mapDir, 'County_heat.json'), heatSource)
await writeFile(join(mapDir, 'County_heat.bin'), heatGzip)
await unlink(join(mapDir, 'County_heat.json.gz')).catch(() => {})
console.log(`County_heat: json=${heatSource.length} gzip=${heatGzip.length} points=${heatPoints.length}`)
