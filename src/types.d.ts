import type { BufferGeometry } from 'three'

declare type Point2 = [number, number]
declare type Point3 = [number, number, number]
declare type Vector3Tuple = [number, number, number]
declare type QuaternionTuple = [number, number, number, number]

declare type PlanetSurfaceType = 'deepWater' | 'shallowWater' | 'sand' | 'tree' | 'rock' | 'snow'

declare type PlanetModelParameters = {
  radius: number
  minGravity: number
  maxGravity: number
  continentsCount: number
  landShare: number
  surfaceRadiusRatio: number
  continentScale: number
  outlinePoints: number
  elevation: {
    amplitude: number
    sharpness: number
    offset: number
    period: number
    persistence: number
    lacunarity: number
    octaves: number
    undulation: number
  }
  continentHeightRatio: number
  continentBevelRatio: number
  terrainColors: {
    deepWater: string
    shallowWater: string
    sand: string
    grass: string
    rock: string
    snow: string
  }
  terrainTransitions: [number, number, number, number, number]
  terrainBlends: [number, number, number, number, number]
}

declare type PlanetContinent = {
  id: number
  name: string
  position: Point3
  rotation: [number, number, number]
  size: number
  surfacePosition: Point3
  surfaceQuaternion: QuaternionTuple
  normal: Point3
  latitude: number
  longitude: number
  landShare: number
  outline: Point2[]
  coordinates: Point3[]
  height: number
  bevelSize: number
}

declare type PlanetMountain = {
  id: number
  chain: PlanetMountainChain
  continent: PlanetContinent
  name: string
  coordinates: Point3
  maxHeight: number
}

declare type PlanetMountainChain = {
  id: number
  continent: PlanetContinent
  name: string
  normal: Point3
  rotation: [number, number, number]
  size: number
  surfaceQuaternion: QuaternionTuple
  coordinates: Point3[]
  maxHeight: number
  maxLength: number
  mountains: PlanetMountain[]
}

declare type PlanetRiver = {
  id: number
  continent: PlanetContinent
  sourceType: 'mountain' | 'lake'
  sourceMountain?: PlanetMountain
  sourceLake?: PlanetLake
  name: string
  coordinates: Point3[]
  maxLength: number
}

declare type PlanetLake = {
  id: number
  continent: PlanetContinent
  name: string
  coordinates: Point3
  radius: number
}

declare type PlanetTerrain = {
  geometry: BufferGeometry
  vertices: Point3[]
  colors: string[]
}

declare type PlanetModel = {
  name: string
  size: number
  gravity: number
  waterColor: string
  groundColor: string
  waterCoverage: number
  parameters: PlanetModelParameters
  terrain: PlanetTerrain
  continents: PlanetContinent[]
  mountainChains: PlanetMountainChain[]
  mountains: PlanetMountain[]
  rivers: PlanetRiver[]
  lakes: PlanetLake[]
  getSurfaceType: (coordinates: Point3) => PlanetSurfaceType
}