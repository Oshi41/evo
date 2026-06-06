import { dotVector, normalizeVector, pointDistance, randomInteger, randomRange } from '../../util/math'
import { randomPrettyName, randomRiverName } from '../../util/word_gen'
import { planetSurfaceCoordinate } from '../terrain'
import type { TerrainFeature } from '../terrain'
import type {PlanetContinent, PlanetLake, PlanetModelParameters, PlanetMountain, PlanetRiver, Point3} from "../../types";

export type RiverFeature = {
  rivers: PlanetRiver[]
  lakes: PlanetLake[]
}

type CandidateStep = {
  normal: Point3
  elevation: number
  score: number
}

type RiverSource = {
  type: 'mountain' | 'lake'
  mountain?: PlanetMountain
  lake?: PlanetLake
  normal: Point3
  elevation: number
}

export function generateRivers(continents: PlanetContinent[], mountains: PlanetMountain[], size: number, parameters: PlanetModelParameters, terrainFeatures: TerrainFeature[]): RiverFeature {
  const lakes: PlanetLake[] = []
  const rivers = continents.flatMap((continent) => {
    const continentMountains = mountains.filter((mountain) => mountain.continent === continent)
    const riversCount = randomInteger(4, 10)
    const rivers: PlanetRiver[] = []

    for (let attempt = 0; rivers.length < riversCount && attempt < riversCount * 12; attempt += 1) {
      const source = randomRiverSource(continent, continentMountains, lakes.length, size, parameters, terrainFeatures)

      if (!source) {
        continue
      }

      const river = generateRiver(continent, source, rivers.length, size, parameters, terrainFeatures)

      if (river) {
        if (source.lake) {
          lakes.push(source.lake)
        }

        rivers.push(river)
      }
    }

    return rivers
  })

  return { rivers, lakes }
}

function generateRiver(continent: PlanetContinent, source: RiverSource, riverIndex: number, size: number, parameters: PlanetModelParameters, terrainFeatures: TerrainFeature[]): PlanetRiver | null {
  const waterLevel = parameters.terrainTransitions[0]
  const preferredDirection = randomTangent(source.normal)
  const normals: Point3[] = [source.normal]
  let currentNormal = source.normal
  let currentElevation = source.elevation
  let length = 0
  const stepDistance = size * randomRange(0.018, 0.032)
  const angularStep = stepDistance / size
  const maxSteps = 180

  for (let step = 0; step < maxSteps && currentElevation > waterLevel; step += 1) {
    const next = nextDownhillStep(currentNormal, currentElevation, preferredDirection, angularStep, step, terrainFeatures)

    if (!next) {
      break
    }

    length += pointDistance(surfacePoint(currentNormal, currentElevation, size, parameters), surfacePoint(next.normal, next.elevation, size, parameters))
    normals.push(next.normal)
    currentNormal = next.normal
    currentElevation = next.elevation
  }

  if (currentElevation > waterLevel || normals.length < 10) {
    return null
  }

  return {
    id: continent.id * 100 + riverIndex,
    continent,
    sourceType: source.type,
    sourceMountain: source.mountain,
    sourceLake: source.lake,
    name: randomRiverName(),
    coordinates: normals.map((normal) => surfacePoint(normal, terrainElevationAt(normal, terrainFeatures), size, parameters)),
    maxLength: length,
  }
}

function randomRiverSource(continent: PlanetContinent, mountains: PlanetMountain[], lakeIndex: number, size: number, parameters: PlanetModelParameters, terrainFeatures: TerrainFeature[]): RiverSource | null {
  const useMountain = mountains.length > 0 && Math.random() < 0.72

  if (useMountain) {
    const mountain = mountains[randomInteger(0, mountains.length - 1)]
    const normal = normalizeVector(mountain.coordinates)
    const elevation = terrainElevationAt(normal, terrainFeatures)

    if (elevation > parameters.terrainTransitions[0]) {
      return { type: 'mountain', mountain, normal, elevation }
    }
  }

  return randomLakeSource(continent, lakeIndex, size, parameters, terrainFeatures)
}

function randomLakeSource(continent: PlanetContinent, lakeIndex: number, size: number, parameters: PlanetModelParameters, terrainFeatures: TerrainFeature[]): RiverSource | null {
  const waterLevel = parameters.terrainTransitions[0]
  let best: RiverSource | null = null

  for (let attempt = 0; attempt < 24; attempt += 1) {
    const angle = randomRange(0, Math.PI * 2)
    const distance = continent.size * Math.sqrt(Math.random()) * randomRange(0.16, 0.62)
    const point = planetSurfaceCoordinate(Math.cos(angle) * distance, Math.sin(angle) * distance, size, continent.surfacePosition, continent.surfaceQuaternion)
    const normal = normalizeVector(point)
    const elevation = terrainElevationAt(normal, terrainFeatures)

    if (elevation <= waterLevel + 0.02) {
      continue
    }

    if (!best || elevation > best.elevation) {
      const lake: PlanetLake = {
        id: lakeIndex,
        continent,
        name: `${randomPrettyName('river')} Lake`,
        coordinates: surfacePoint(normal, elevation, size, parameters),
        radius: size * randomRange(0.032, 0.058),
      }

      best = { type: 'lake', lake, normal, elevation }
    }
  }

  return best
}

function nextDownhillStep(currentNormal: Point3, currentElevation: number, preferredDirection: Point3, angularStep: number, step: number, terrainFeatures: TerrainFeature[]): CandidateStep | null {
  const samples = 24
  const curve = Math.sin(step * 0.35 + preferredDirection[0] * 6.7 + preferredDirection[1] * 4.9) * 0.9
  let best: CandidateStep | null = null

  for (let index = 0; index < samples; index += 1) {
    const angle = (index / samples) * Math.PI * 2 + curve
    const tangent = tangentFromAngle(currentNormal, preferredDirection, angle)
    const candidateNormal = normalizeVector([
      currentNormal[0] * Math.cos(angularStep) + tangent[0] * Math.sin(angularStep),
      currentNormal[1] * Math.cos(angularStep) + tangent[1] * Math.sin(angularStep),
      currentNormal[2] * Math.cos(angularStep) + tangent[2] * Math.sin(angularStep),
    ])
    const elevation = terrainElevationAt(candidateNormal, terrainFeatures)

    if (elevation > currentElevation) {
      continue
    }

    const downhill = currentElevation - elevation
    const forward = dotVector(tangent, preferredDirection)
    const meander = Math.sin(angle * 2.1 + curve + step * 0.17)
    const score = downhill * 1.6 + forward * 0.026 + meander * 0.012

    if (!best || score > best.score) {
      best = { normal: candidateNormal, elevation, score }
    }
  }

  return best
}

function terrainElevationAt(normal: Point3, terrainFeatures: TerrainFeature[]): number {
  return terrainFeatures.reduce((elevation, feature) => Math.max(elevation, feature.elevation(normal)), -Infinity)
}

function surfacePoint(normal: Point3, elevation: number, size: number, parameters: PlanetModelParameters): Point3 {
  const radius = size + elevation * size * parameters.continentHeightRatio + size * 0.003

  return [normal[0] * radius, normal[1] * radius, normal[2] * radius]
}

function randomTangent(normal: Point3): Point3 {
  const seed: Point3 = Math.abs(normal[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]
  const cross: Point3 = [
    normal[1] * seed[2] - normal[2] * seed[1],
    normal[2] * seed[0] - normal[0] * seed[2],
    normal[0] * seed[1] - normal[1] * seed[0],
  ]

  return tangentFromAngle(normal, normalizeVector(cross), randomRange(0, Math.PI * 2))
}

function tangentFromAngle(normal: Point3, tangent: Point3, angle: number): Point3 {
  const bitangent = normalizeVector([
    normal[1] * tangent[2] - normal[2] * tangent[1],
    normal[2] * tangent[0] - normal[0] * tangent[2],
    normal[0] * tangent[1] - normal[1] * tangent[0],
  ])
  const result: Point3 = [
    tangent[0] * Math.cos(angle) + bitangent[0] * Math.sin(angle),
    tangent[1] * Math.cos(angle) + bitangent[1] * Math.sin(angle),
    tangent[2] * Math.cos(angle) + bitangent[2] * Math.sin(angle),
  ]

  return normalizeVector([
    result[0] - normal[0] * dotVector(result, normal),
    result[1] - normal[1] * dotVector(result, normal),
    result[2] - normal[2] * dotVector(result, normal),
  ])
}