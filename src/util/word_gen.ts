type NameKind = 'planet' | 'continent' | 'mountain' | 'river' | 'person' | 'species' | 'resource'

const PREFIXES = [
  'ar',
  'el',
  'io',
  'va',
  'lu',
  'ka',
  'ze',
  'no',
  'ri',
  'sa',
  'th',
  'my',
  'qu',
]

const VOWELS = ['a', 'e', 'i', 'o', 'u', 'ae', 'io', 'ou']

const SUFFIXES = [
  'ra',
  'lon',
  'mir',
  'thys',
  'vyn',
  'dor',
  'lia',
  'nox',
  'dune',
  'crest',
  'mere',
  'is',
]

const SPECIES_SUFFIXES = ['ians', 'ites', 'ari', 'ori', 'oids', 'kin']
const RESOURCE_SUFFIXES = ['ite', 'stone', 'crystal', 'ore', 'sap', 'fiber']

function pick<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)]
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

function buildBaseName(): string {
  const core = `${pick(PREFIXES)}${pick(VOWELS)}${pick(SUFFIXES)}`
  return capitalize(core)
}

export function randomPrettyName(kind: NameKind): string {
  const base = buildBaseName()

  if (kind === 'species') {
    return `${base}${pick(SPECIES_SUFFIXES)}`
  }

  if (kind === 'resource') {
    return `${base}${pick(RESOURCE_SUFFIXES)}`
  }

  return base
}

export function randomPlanetName(): string {
  return randomPrettyName('planet')
}

export function randomContinentName(): string {
  return randomPrettyName('continent')
}

export function randomMountainName(): string {
  return randomPrettyName('mountain')
}

export function randomRiverName(): string {
  return `${randomPrettyName('river')} River`
}

export function randomPersonName(): string {
  return randomPrettyName('person')
}

export function randomSpeciesName(): string {
  return randomPrettyName('species')
}

export function randomResourceName(): string {
  return randomPrettyName('resource')
}
