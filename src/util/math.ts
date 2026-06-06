import type { QuaternionTuple, Vector3Tuple } from '../types'

export function randomRange(min: number, max: number): number {
  return min + Math.random() * (max - min)
}

export function randomInteger(min: number, max: number): number {
  return Math.floor(randomRange(min, max + 1))
}

export function fibonacciSpherePoint(index: number, count: number): Vector3Tuple {
  const goldenAngle = Math.PI * (3 - Math.sqrt(5))
  const y = 1 - (index + 0.5) * (2 / count)
  const radius = Math.sqrt(1 - y * y)
  const theta = goldenAngle * index

  return [Math.cos(theta) * radius, y, Math.sin(theta) * radius]
}

export function normalizeVector([x, y, z]: Vector3Tuple): Vector3Tuple {
  const length = Math.sqrt(x * x + y * y + z * z)

  return [x / length, y / length, z / length]
}

export function quaternionFromUnitVectors(from: Vector3Tuple, to: Vector3Tuple): QuaternionTuple {
  const [fromX, fromY, fromZ] = from
  const [toX, toY, toZ] = to
  const dot = fromX * toX + fromY * toY + fromZ * toZ

  if (dot < -0.999999) {
    return [0, 1, 0, 0]
  }

  const crossX = fromY * toZ - fromZ * toY
  const crossY = fromZ * toX - fromX * toZ
  const crossZ = fromX * toY - fromY * toX
  const w = 1 + dot
  const length = Math.sqrt(crossX * crossX + crossY * crossY + crossZ * crossZ + w * w)

  return [crossX / length, crossY / length, crossZ / length, w / length]
}

export function multiplyQuaternions(first: QuaternionTuple, second: QuaternionTuple): QuaternionTuple {
  const [ax, ay, az, aw] = first
  const [bx, by, bz, bw] = second

  return [
    ax * bw + aw * bx + ay * bz - az * by,
    ay * bw + aw * by + az * bx - ax * bz,
    az * bw + aw * bz + ax * by - ay * bx,
    aw * bw - ax * bx - ay * by - az * bz,
  ]
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

export function smoothstep(edge0: number, edge1: number, value: number): number {
  const x = clamp((value - edge0) / (edge1 - edge0), 0, 1)

  return x * x * (3 - 2 * x)
}

export function lerp(first: number, second: number, amount: number): number {
  return first + (second - first) * amount
}

export function dotVector(first: Vector3Tuple, second: Vector3Tuple): number {
  return first[0] * second[0] + first[1] * second[1] + first[2] * second[2]
}

export function pointDistance(first: Vector3Tuple, second: Vector3Tuple): number {
  const x = second[0] - first[0]
  const y = second[1] - first[1]
  const z = second[2] - first[2]

  return Math.sqrt(x * x + y * y + z * z)
}

export function rotateVectorByQuaternion([x, y, z]: Vector3Tuple, [qx, qy, qz, qw]: QuaternionTuple): Vector3Tuple {
  const tx = 2 * (qy * z - qz * y)
  const ty = 2 * (qz * x - qx * z)
  const tz = 2 * (qx * y - qy * x)

  return [
    x + qw * tx + qy * tz - qz * ty,
    y + qw * ty + qz * tx - qx * tz,
    z + qw * tz + qx * ty - qy * tx,
  ]
}