import { randomWarmColor } from '../util/color'
import { normalizeVector, randomInteger, randomRange } from '../util/math'
import { randomPlanetName } from '../util/word_gen'
import { generateContinentFeature } from './features/continents'
import { generateMountainChainFeature } from './features/mountain_chains'
import { generateRivers } from './features/rivers'
import { planetTerrainGeometry, terrainElevation, terrainSurfaceType } from './terrain'
import type {PlanetModel, PlanetModelParameters, PlanetSurfaceType, Point3} from "../types";

export const defaultPlanetModelParameters: PlanetModelParameters = {
  radius: 1.25,
  minGravity: 3.5,
  maxGravity: 24.5,
  continentsCount: 4,
  landShare: 0.48,
  surfaceRadiusRatio: 0.9,
  continentScale: 2.25,
  outlinePoints: 72,
  elevation: {
    amplitude: 1.08,
    sharpness: 5.1,
    offset: -0.06,
    period: 0.78,
    persistence: 0.5,
    lacunarity: 2.25,
    octaves: 7,
    undulation: 0,
  },
  continentHeightRatio: 0.058,
  continentBevelRatio: 0.006,
  terrainColors: {
    deepWater: '#063875',
    shallowWater: '#1b78a3',
    sand: '#c9b27a',
    grass: '#2f7d32',
    rock: '#6f715f',
    snow: '#f1f7fb',
  },
  terrainTransitions: [0, 0.065, 0.28, 0.62, 0.92],
  terrainBlends: [0.035, 0.028, 0.1, 0.14, 0.1],
}

function randomPlanetModelParameters(): PlanetModelParameters {
  return {
    ...defaultPlanetModelParameters,
    radius: randomRange(0.9, 1.8),
    continentsCount: randomInteger(2, 5),
    landShare: randomRange(0.5, 0.75),
  }
}

export function generatePlanetModel(parameters: PlanetModelParameters = randomPlanetModelParameters()): PlanetModel {
  const size = parameters.radius
  const gravity = randomRange(parameters.minGravity, parameters.maxGravity)
  const waterCoverage = 1 - parameters.landShare
  const continentFeature = generateContinentFeature(size, parameters)
  const mountainChainFeature = generateMountainChainFeature(continentFeature.continents, size, parameters, gravity)
  const terrainFeatures = [continentFeature, mountainChainFeature]
  const riverFeature = generateRivers(continentFeature.continents, mountainChainFeature.mountains, size, parameters, terrainFeatures)
  const terrain = planetTerrainGeometry(size, parameters, terrainFeatures, riverFeature.rivers, riverFeature.lakes)
  const getSurfaceType = (coordinates: Point3): PlanetSurfaceType => {
    const normal = normalizeVector(coordinates)
    const elevation = terrainElevation(normal, terrainFeatures)

    return terrainSurfaceType(elevation, parameters)
  }

  return {
    name: randomPlanetName(),
    size,
    gravity,
    waterColor: parameters.terrainColors.deepWater,
    groundColor: parameters.terrainColors.grass || randomWarmColor(),
    waterCoverage,
    parameters,
    terrain,
    continents: continentFeature.continents,
    mountainChains: mountainChainFeature.mountainChains,
    mountains: [...mountainChainFeature.mountains],
    rivers: riverFeature.rivers,
    lakes: riverFeature.lakes,
    getSurfaceType,
  }
}
