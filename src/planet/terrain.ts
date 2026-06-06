import { Color, Float32BufferAttribute, SphereGeometry } from 'three'
import {
  clamp,
  dotVector,
  lerp,
  multiplyQuaternions,
  normalizeVector,
  quaternionFromUnitVectors,
  rotateVectorByQuaternion,
  smoothstep,
} from '../util/math'
import type {
  PlanetContinent,
  PlanetLake,
  PlanetModelParameters,
  PlanetMountainChain,
  PlanetRiver,
  PlanetSurfaceType,
  PlanetTerrain,
  Point2,
  Point3,
  QuaternionTuple,
} from '../types'

export type TerrainFeature = {
  elevation: (normal: Point3) => number
}

export function surfaceQuaternion(normal: Point3, rotation: [number, number, number]): QuaternionTuple {
  const alignToSurface = quaternionFromUnitVectors([0, 0, 1], normal)
  const halfAngle = rotation[2] / 2
  const rotateAroundSurface: QuaternionTuple = [0, 0, Math.sin(halfAngle), Math.cos(halfAngle)]

  return multiplyQuaternions(alignToSurface, rotateAroundSurface)
}

export function planetSurfaceCoordinate(x: number, y: number, size: number, surfacePosition: Point3, surfaceQuaternion: QuaternionTuple): Point3 {
  const length = Math.sqrt(x * x + y * y + size * size)
  const localPoint: Point3 = [
    (x / length) * size,
    (y / length) * size,
    (size / length) * size - size,
  ]
  const rotatedPoint = rotateVectorByQuaternion(localPoint, surfaceQuaternion)

  return [
    surfacePosition[0] + rotatedPoint[0],
    surfacePosition[1] + rotatedPoint[1],
    surfacePosition[2] + rotatedPoint[2],
  ]
}

export function terrainNoise(normal: Point3, parameters: PlanetModelParameters): number {
  let amplitude = 1
  let frequency = 1 / parameters.elevation.period
  let value = 0
  let totalAmplitude = 0

  for (let octave = 0; octave < parameters.elevation.octaves; octave += 1) {
    value += (valueNoise(normal[0] * frequency, normal[1] * frequency, normal[2] * frequency) * 2 - 1) * amplitude
    totalAmplitude += amplitude
    amplitude *= parameters.elevation.persistence
    frequency *= parameters.elevation.lacunarity
  }

  return value / totalAmplitude
}

export function continentMask(normal: Point3, continent: PlanetContinent, parameters: PlanetModelParameters): number {
  const dot = dotVector(normal, continent.normal)
  const angularDistance = Math.acos(clamp(dot, -1, 1))
  const tangent: Point3 = [
    normal[0] - continent.normal[0] * dot,
    normal[1] - continent.normal[1] * dot,
    normal[2] - continent.normal[2] * dot,
  ]
  const tangentLength = Math.sqrt(dotVector(tangent, tangent))

  if (tangentLength < 0.000001) {
    return 1
  }

  const tangentDirection: Point3 = [tangent[0] / tangentLength, tangent[1] / tangentLength, tangent[2] / tangentLength]
  const localX = rotateVectorByQuaternion([1, 0, 0], continent.surfaceQuaternion)
  const localY = rotateVectorByQuaternion([0, 1, 0], continent.surfaceQuaternion)
  const distance = angularDistance * parameters.radius
  const x = dotVector(tangentDirection, localX) * distance
  const y = dotVector(tangentDirection, localY) * distance
  const angle = Math.atan2(y, x)
  const outlineRadius = outlineRadiusAtAngle(continent.outline, angle)
  const coastNoise = terrainNoise([
    normal[0] + continent.id * 3.17,
    normal[1] - continent.id * 2.31,
    normal[2] + continent.id * 1.43,
  ], parameters)
  const fineCoastNoise = terrainNoise([
    normal[2] * 2.9 - continent.id * 1.83,
    normal[0] * 2.9 + continent.id * 2.47,
    normal[1] * 2.9 - continent.id * 1.12,
  ], parameters)
  const raggedRadius = outlineRadius * (1.08 + coastNoise * 0.3 + fineCoastNoise * 0.14)
  const edge = 1 - Math.sqrt(x * x + y * y) / raggedRadius

  return smoothstep(-0.18, 0.14, edge) * 1.36 - 0.52
}

export function gravityMountainScale(gravity: number, parameters: PlanetModelParameters): number {
  const gravityAmount = clamp((gravity - parameters.minGravity) / (parameters.maxGravity - parameters.minGravity), 0, 1)

  return lerp(1.15, 0.42, gravityAmount)
}

export function gravityWaterMountainCurve(gravity: number, parameters: PlanetModelParameters): number {
  const gravityAmount = clamp((gravity - parameters.minGravity) / (parameters.maxGravity - parameters.minGravity), 0, 1)

  return lerp(0.68, 0.28, gravityAmount)
}

export function terrainElevation(normal: Point3, features: TerrainFeature[]): number {
  return features.reduce((elevation, feature) => Math.max(elevation, feature.elevation(normal)), -Infinity)
}

export function planetTerrainGeometry(size: number, parameters: PlanetModelParameters, features: TerrainFeature[], rivers: PlanetRiver[] = [], lakes: PlanetLake[] = []): PlanetTerrain {
  const geometry = new SphereGeometry(size, 192, 144)
  const positions = geometry.attributes.position
  const vertices: Point3[] = []
  const colors: string[] = []
  const colorBuffer: number[] = []

  for (let index = 0; index < positions.count; index += 1) {
    const x = positions.getX(index)
    const y = positions.getY(index)
    const z = positions.getZ(index)
    const normal = normalizeVector([x, y, z])
    const elevation = terrainElevation(normal, features)
    const river = riverMask(normal, rivers)
    const lake = lakeMask(normal, lakes, size)
    const water = Math.max(river, lake)
    const waterElevation = elevation - river * 0.028 - lake * 0.052
    const radius = size + waterElevation * size * parameters.continentHeightRatio
    const point: Point3 = [normal[0] * radius, normal[1] * radius, normal[2] * radius]
    const color = water > 0 ? mixColor(terrainColor(elevation, parameters), parameters.terrainColors.shallowWater, water) : terrainColor(elevation, parameters)
    const vertexColor = new Color(color)

    positions.setXYZ(index, point[0], point[1], point[2])
    vertices.push(point)
    colors.push(color)
    colorBuffer.push(vertexColor.r, vertexColor.g, vertexColor.b)
  }

  geometry.setAttribute('color', new Float32BufferAttribute(colorBuffer, 3))
  geometry.computeVertexNormals()

  return { geometry, vertices, colors }
}

export function terrainSurfaceType(elevation: number, parameters: PlanetModelParameters): PlanetSurfaceType {
  const [waterLevel, sandLevel, , rockLevel, snowLevel] = parameters.terrainTransitions

  if (elevation < waterLevel - parameters.terrainBlends[0]) {
    return 'deepWater'
  }

  if (elevation < waterLevel) {
    return 'shallowWater'
  }

  if (elevation < sandLevel) {
    return 'sand'
  }

  if (elevation < rockLevel) {
    return 'tree'
  }

  if (elevation < snowLevel) {
    return 'rock'
  }

  return 'snow'
}

export function chainCurveY(x: number, chain: Pick<PlanetMountainChain, 'rotation' | 'size'>): number {
  return Math.sin(x * 1.55 / chain.size + chain.rotation[0] * 2.6) * chain.size * 0.16
}

function fade(value: number): number {
  return value * value * value * (value * (value * 6 - 15) + 10)
}

function hashNoise(x: number, y: number, z: number): number {
  const value = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453123

  return value - Math.floor(value)
}

function valueNoise(x: number, y: number, z: number): number {
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  const z0 = Math.floor(z)
  const tx = fade(x - x0)
  const ty = fade(y - y0)
  const tz = fade(z - z0)

  const c000 = hashNoise(x0, y0, z0)
  const c100 = hashNoise(x0 + 1, y0, z0)
  const c010 = hashNoise(x0, y0 + 1, z0)
  const c110 = hashNoise(x0 + 1, y0 + 1, z0)
  const c001 = hashNoise(x0, y0, z0 + 1)
  const c101 = hashNoise(x0 + 1, y0, z0 + 1)
  const c011 = hashNoise(x0, y0 + 1, z0 + 1)
  const c111 = hashNoise(x0 + 1, y0 + 1, z0 + 1)
  const x00 = lerp(c000, c100, tx)
  const x10 = lerp(c010, c110, tx)
  const x01 = lerp(c001, c101, tx)
  const x11 = lerp(c011, c111, tx)
  const y0Value = lerp(x00, x10, ty)
  const y1Value = lerp(x01, x11, ty)

  return lerp(y0Value, y1Value, tz)
}

function outlineRadiusAtAngle(outline: Point2[], angle: number): number {
  const normalizedAngle = angle < 0 ? angle + Math.PI * 2 : angle
  const position = (normalizedAngle / (Math.PI * 2)) * outline.length
  const index = Math.floor(position) % outline.length
  const nextIndex = (index + 1) % outline.length
  const amount = position - Math.floor(position)
  const [x, y] = outline[index]
  const [nextX, nextY] = outline[nextIndex]
  const radius = Math.sqrt(x * x + y * y)
  const nextRadius = Math.sqrt(nextX * nextX + nextY * nextY)

  return lerp(radius, nextRadius, amount)
}

function mixColor(first: string, second: string, amount: number): string {
  const color = new Color(first).lerp(new Color(second), amount)

  return `#${color.getHexString()}`
}

function terrainColor(elevation: number, parameters: PlanetModelParameters): string {
  const { terrainColors, terrainTransitions, terrainBlends } = parameters

  if (elevation < terrainTransitions[0]) {
    return mixColor(terrainColors.deepWater, terrainColors.shallowWater, smoothstep(terrainTransitions[0] - terrainBlends[0], terrainTransitions[0], elevation))
  }

  if (elevation < terrainTransitions[1]) {
    return mixColor(terrainColors.shallowWater, terrainColors.sand, smoothstep(terrainTransitions[1] - terrainBlends[1], terrainTransitions[1], elevation))
  }

  if (elevation < terrainTransitions[2]) {
    return mixColor(terrainColors.sand, terrainColors.grass, smoothstep(terrainTransitions[2] - terrainBlends[2], terrainTransitions[2], elevation))
  }

  if (elevation < terrainTransitions[4]) {
    return mixColor(terrainColors.grass, terrainColors.rock, smoothstep(terrainTransitions[3] - terrainBlends[3], terrainTransitions[3], elevation))
  }

  return mixColor(terrainColors.rock, terrainColors.snow, smoothstep(terrainTransitions[4] - terrainBlends[4], terrainTransitions[4], elevation))
}

function riverMask(normal: Point3, rivers: PlanetRiver[]): number {
  let mask = 0

  for (const river of rivers) {
    for (const coordinate of river.coordinates) {
      const riverNormal = normalizeVector(coordinate)
      const distance = Math.acos(clamp(dotVector(normal, riverNormal), -1, 1))

      mask = Math.max(mask, smoothstep(0.026, 0.006, distance))
    }
  }

  return mask
}

function lakeMask(normal: Point3, lakes: PlanetLake[], size: number): number {
  let mask = 0

  for (const lake of lakes) {
    const lakeNormal = normalizeVector(lake.coordinates)
    const distance = Math.acos(clamp(dotVector(normal, lakeNormal), -1, 1)) * size

    mask = Math.max(mask, smoothstep(lake.radius, lake.radius * 0.62, distance))
  }

  return mask
}