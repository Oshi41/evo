import { clamp, dotVector, lerp, pointDistance, randomInteger, randomRange, rotateVectorByQuaternion, smoothstep } from '../../util/math'
import { randomMountainName } from '../../util/word_gen'
import { chainCurveY, continentMask, gravityMountainScale, planetSurfaceCoordinate, terrainNoise } from '../terrain'
import type {PlanetContinent, PlanetModelParameters, PlanetMountain, PlanetMountainChain, Point3} from "../../types";

export type MountainChainFeature = {
  mountainChains: PlanetMountainChain[]
  mountains: PlanetMountain[]
  elevation: (normal: Point3) => number
}

export function generateMountainChainFeature(continents: PlanetContinent[], size: number, parameters: PlanetModelParameters, gravity: number): MountainChainFeature {
  const mountainChains = generateMountainChains(continents, size, parameters, gravity)

  return {
    mountainChains,
    mountains: mountainChains.flatMap((chain) => chain.mountains),
    elevation: (normal) => mountainChainElevation(normal, continents, mountainChains, parameters, gravity),
  }
}

function mountainChainElevation(normal: Point3, continents: PlanetContinent[], mountainChains: PlanetMountainChain[], parameters: PlanetModelParameters, gravity: number): number {
  const continentScore = continents.reduce((score, continent) => Math.max(score, continentMask(normal, continent, parameters)), -1)
  const noise = terrainNoise(normal, parameters)
  const detailNoise = terrainNoise([normal[1], normal[2], normal[0]], parameters)
  const shapedLand = continentScore + noise * 0.42 + detailNoise * 0.2 + parameters.elevation.offset

  if (shapedLand < 0) {
    return shapedLand * 0.24
  }

  const mountainNoise = terrainNoise([normal[2] * 1.7, normal[0] * 1.7, normal[1] * 1.7], parameters)
  const ridgeNoise = 1 - Math.abs(terrainNoise([normal[0] * 3.2, normal[2] * 3.2, normal[1] * 3.2], parameters) * 2)
  const peakNoise = Math.max(0, terrainNoise([normal[2] * 5.4, normal[1] * 5.4, normal[0] * 5.4], parameters))
  const foldedChainNoise = terrainNoise([
    normal[2] * 6.8 - normal[1] * 1.4,
    normal[0] * 6.8 + normal[2] * 1.4,
    normal[1] * 6.8 - normal[0] * 1.4,
  ], parameters)
  const mountainChain = mountainChains.reduce((chain, mountainChain) => {
    const continent = mountainChain.continent
    const landMask = smoothstep(0.04, 0.46, continentMask(normal, continent, parameters))

    return Math.max(chain, landMask * continentMountainChain(normal, mountainChain, parameters))
  }, 0)
  const chainSpikes = Math.pow(smoothstep(0.54, 0.94, ridgeNoise + peakNoise * 0.48 + Math.max(0, foldedChainNoise) * 0.32), 2.7)
  const continentInterior = smoothstep(0.24, 0.78, shapedLand)

  return continentInterior * mountainChain * gravityMountainScale(gravity, parameters) * (chainSpikes * 1.65 + peakNoise * peakNoise * 0.24 + Math.max(0, mountainNoise) * 0.1)
}

function continentMountainChain(normal: Point3, chain: PlanetMountainChain, parameters: PlanetModelParameters): number {
  const dot = dotVector(normal, chain.normal)
  const angularDistance = Math.acos(clamp(dot, -1, 1))
  const tangent: Point3 = [
    normal[0] - chain.normal[0] * dot,
    normal[1] - chain.normal[1] * dot,
    normal[2] - chain.normal[2] * dot,
  ]
  const tangentLength = Math.sqrt(dotVector(tangent, tangent))

  if (tangentLength < 0.000001) {
    return 0
  }

  const tangentDirection: Point3 = [tangent[0] / tangentLength, tangent[1] / tangentLength, tangent[2] / tangentLength]
  const localX = rotateVectorByQuaternion([1, 0, 0], chain.surfaceQuaternion)
  const localY = rotateVectorByQuaternion([0, 1, 0], chain.surfaceQuaternion)
  const distance = angularDistance * parameters.radius
  const x = dotVector(tangentDirection, localX) * distance
  const y = dotVector(tangentDirection, localY) * distance
  const chainCurve = chainCurveY(x, chain)
  const chainWidth = chain.size * 0.18
  const chainDistance = Math.abs(y - chainCurve) / chainWidth
  const alongChain = smoothstep(0.92, 0.32, Math.abs(x) / chain.size)
  const chainNoise = terrainNoise([
    normal[0] * 1.2 + chain.id * 2.17,
    normal[1] * 1.2 - chain.id * 1.71,
    normal[2] * 1.2 + chain.id * 1.39,
  ], parameters)

  return smoothstep(1.05, 0.18, chainDistance) * alongChain * (0.74 + Math.max(0, chainNoise) * 0.26)
}

function generateMountainChains(continents: PlanetContinent[], size: number, parameters: PlanetModelParameters, gravity: number): PlanetMountainChain[] {
  const gravityScale = gravityMountainScale(gravity, parameters)

  return continents.map((continent) => {
    const coordinates = mountainChainCoordinates(continent, size, 24)
    const maxHeight = size * parameters.continentHeightRatio * gravityScale * randomRange(1.35, 1.95)
    const mountainsCount = randomInteger(2, 5)
    const chain: PlanetMountainChain = {
      id: continent.id,
      continent,
      name: `${randomMountainName()} Chain`,
      normal: continent.normal,
      rotation: continent.rotation,
      size: continent.size,
      surfaceQuaternion: continent.surfaceQuaternion,
      coordinates,
      maxHeight,
      maxLength: mountainChainLength(coordinates),
      mountains: [],
    }
    const mountains: PlanetMountain[] = Array.from({ length: mountainsCount }, (_, mountainIndex) => {
      const amount = (mountainIndex + 1) / (mountainsCount + 1)
      const x = lerp(-continent.size * 0.7, continent.size * 0.7, amount + randomRange(-0.08, 0.08))
      const y = chainCurveY(x, continent) + randomRange(-continent.size * 0.05, continent.size * 0.05)

      return {
        id: continent.id * 10 + mountainIndex,
        chain,
        continent,
        name: randomMountainName(),
        coordinates: planetSurfaceCoordinate(x, y, size, continent.surfacePosition, continent.surfaceQuaternion),
        maxHeight: maxHeight * randomRange(0.65, 1),
      }
    })

    chain.mountains = mountains

    return chain
  })
}

function mountainChainCoordinates(continent: PlanetContinent, size: number, points: number): Point3[] {
  return Array.from({ length: points }, (_, index) => {
    const amount = points === 1 ? 0.5 : index / (points - 1)
    const x = lerp(-continent.size * 0.86, continent.size * 0.86, amount)
    const y = chainCurveY(x, continent)

    return planetSurfaceCoordinate(x, y, size, continent.surfacePosition, continent.surfaceQuaternion)
  })
}

function mountainChainLength(coordinates: Point3[]): number {
  return coordinates.reduce((length, coordinate, index) => {
    if (index === 0) {
      return length
    }

    return length + pointDistance(coordinate, coordinates[index - 1])
  }, 0)
}