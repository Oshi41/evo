import { fibonacciSpherePoint, normalizeVector, randomRange } from '../../util/math'
import { randomContinentName } from '../../util/word_gen'
import type { PlanetContinent, PlanetModelParameters, Point2, Point3, QuaternionTuple } from '../../types'
import { continentMask, planetSurfaceCoordinate, surfaceQuaternion, terrainNoise } from '../terrain'

export type ContinentFeature = {
  continents: PlanetContinent[]
  elevation: (normal: Point3) => number
}

export function generateContinentFeature(size: number, parameters: PlanetModelParameters): ContinentFeature {
  const continentsCount = parameters.continentsCount
  const landShare = parameters.landShare
  const surfaceRadius = size * parameters.surfaceRadiusRatio
  const randomWeights = Array.from({ length: continentsCount }, () => randomRange(0.85, 1.15))
  const totalWeight = randomWeights.reduce((sum, weight) => sum + weight, 0)
  const normalizedShares = randomWeights.map((weight) => weight / totalWeight)
  const continents = Array.from({ length: continentsCount }, (_, index) => {
    const [x, y, z] = fibonacciSpherePoint(index, continentsCount)
    const continentLandShare = landShare * normalizedShares[index]
    const continentSize = parameters.continentScale * surfaceRadius * Math.sqrt(continentLandShare)
    const position: Point3 = [
      x * surfaceRadius,
      y * surfaceRadius,
      z * surfaceRadius,
    ]
    const rotation: [number, number, number] = [Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI]
    const continent = {
      id: index,
      rotation,
      size: continentSize,
    }
    const normal = normalizeVector(position)
    const surfacePosition: Point3 = [normal[0] * size, normal[1] * size, normal[2] * size]
    const quaternion = surfaceQuaternion(normal, rotation)
    const outline = continentOutline(continent, parameters.outlinePoints)
    const height = size * parameters.continentHeightRatio
    const bevelSize = size * parameters.continentBevelRatio

    return {
      id: index,
      name: randomContinentName(),
      position,
      rotation,
      size: continentSize,
      surfacePosition,
      surfaceQuaternion: quaternion,
      normal,
      latitude: Math.asin(normal[1]) * 180 / Math.PI,
      longitude: Math.atan2(normal[2], normal[0]) * 180 / Math.PI,
      landShare: continentLandShare,
      outline,
      coordinates: continentCoordinates(outline, size, surfacePosition, quaternion),
      height,
      bevelSize,
    }
  })

  return {
    continents,
    elevation: (normal) => continentElevation(normal, continents, parameters),
  }
}

export function continentScore(normal: Point3, continents: PlanetContinent[], parameters: PlanetModelParameters): number {
  return continents.reduce((score, continent) => Math.max(score, continentMask(normal, continent, parameters)), -1)
}

function continentElevation(normal: Point3, continents: PlanetContinent[], parameters: PlanetModelParameters): number {
  const score = continentScore(normal, continents, parameters)
  const noise = terrainNoise(normal, parameters)
  const detailNoise = terrainNoise([normal[1], normal[2], normal[0]], parameters)
  const shapedLand = score + noise * 0.42 + detailNoise * 0.2 + parameters.elevation.offset

  if (shapedLand < 0) {
    return shapedLand * 0.24
  }

  const baseElevation = Math.pow(shapedLand, parameters.elevation.sharpness) * parameters.elevation.amplitude * 0.64
  const mountainNoise = terrainNoise([normal[2] * 1.7, normal[0] * 1.7, normal[1] * 1.7], parameters)
  const ridgeNoise = 1 - Math.abs(terrainNoise([normal[0] * 3.2, normal[2] * 3.2, normal[1] * 3.2], parameters) * 2)
  const hills = Math.max(0, smoothstepLocal(0.025, 0.64, shapedLand) * (detailNoise * 0.18 + mountainNoise * 0.14 + ridgeNoise * 0.08))

  return Math.max(0, baseElevation + hills)
}

function continentOutline(continent: Pick<PlanetContinent, 'id' | 'rotation' | 'size'>, points: number): Point2[] {
  return Array.from({ length: points }, (_, index) => {
    const angle = (index / points) * Math.PI * 2
    const wave =
      Math.sin(angle * 3 + continent.id * 1.7) * 0.18 +
      Math.sin(angle * 5 + continent.rotation[0] * 2.1) * 0.1 +
      Math.sin(angle * 9 + continent.rotation[1] * 2.7) * 0.08 +
      Math.sin(angle * 17 + continent.rotation[2] * 1.9) * 0.035
    const radius = continent.size * (0.74 + wave)

    return [Math.cos(angle) * radius, Math.sin(angle) * radius]
  })
}

function continentCoordinates(outline: Point2[], size: number, surfacePosition: Point3, surfaceQuaternion: QuaternionTuple): Point3[] {
  return outline.map(([x, y]) => planetSurfaceCoordinate(x, y, size, surfacePosition, surfaceQuaternion))
}

function smoothstepLocal(edge0: number, edge1: number, value: number): number {
  const amount = Math.min(Math.max((value - edge0) / (edge1 - edge0), 0), 1)

  return amount * amount * (3 - 2 * amount)
}