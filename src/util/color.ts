export function randomWarmColor(): string{
  const hue = 20 + Math.random() * 40
  const saturation = 65 + Math.random() * 30
  const lightness = 45 + Math.random() * 20

  return `hsl(${hue.toFixed(0)}, ${saturation.toFixed(0)}%, ${lightness.toFixed(0)}%)`
}

export function randomColColor(): string{
  const hue = 180 + Math.random() * 80
  const saturation = 55 + Math.random() * 35
  const lightness = 40 + Math.random() * 25

  return `hsl(${hue.toFixed(0)}, ${saturation.toFixed(0)}%, ${lightness.toFixed(0)}%)`
}
