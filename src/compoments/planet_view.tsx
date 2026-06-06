import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import type { Group } from 'three'
import type { PlanetModel } from '../types'

type PlanetViewProps = {
  model: PlanetModel
  scale?: number
  close?: boolean
}

export default function PlanetView({ model, scale = 1, close = false }: PlanetViewProps) {
  const planetRef = useRef<Group>(null)
  const dragState = useRef<{ dragging: boolean; x: number; y: number }>({
    dragging: false,
    x: 0,
    y: 0,
  })

  useFrame(() => {
    if (!planetRef.current || dragState.current.dragging) return
    planetRef.current.rotation.y += 0.002
  })

  function handlePointerDown(e: { clientX: number; clientY: number; stopPropagation: () => void }) {
    e.stopPropagation()
    dragState.current.dragging = true
    dragState.current.x = e.clientX
    dragState.current.y = e.clientY
  }

  function handlePointerMove(e: { clientX: number; clientY: number; stopPropagation: () => void }) {
    if (!dragState.current.dragging || !planetRef.current) return
    e.stopPropagation()

    const dx = e.clientX - dragState.current.x
    const dy = e.clientY - dragState.current.y

    planetRef.current.rotation.y += dx * 0.01
    planetRef.current.rotation.x += dy * 0.01

    dragState.current.x = e.clientX
    dragState.current.y = e.clientY
  }

  function stopDragging() {
    dragState.current.dragging = false
  }

  return (
    <group
      ref={planetRef}
      scale={scale}
      position={[close ? -0.8 : 0, close ? -0.3 : 0, 0]}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={stopDragging}
      onPointerOut={stopDragging}
      onPointerLeave={stopDragging}
      onPointerMissed={stopDragging}
    >
      <mesh>
        <primitive object={model.terrain.geometry} attach="geometry" />
        <meshStandardMaterial vertexColors roughness={0.95} metalness={0.05} />
      </mesh>
    </group>
  )
}