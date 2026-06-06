import { Canvas, useFrame } from '@react-three/fiber'
import { Float, Html, OrbitControls } from '@react-three/drei'
import { useMemo, useState } from 'react'
import type { JSX } from 'react'
import { generatePlanetModel } from './planet/planet'

type Screen = 'main' | 'start' | 'editor'
type Strategy = 'aggressive' | 'peaceful' | null

type CellPart = {
  id: number
  name: string
  size: number
  dnaCost: number
}

type GameState = {
  started: boolean
  screen: Screen
  strategy: Strategy
  cellColor: string
  cellParts: CellPart[]
}

const STORAGE_KEY = 'evo-game-save'

const PART_LIBRARY = [
  { name: 'Flagella', dnaCost: 3, defaultSize: 1 },
  { name: 'Spike', dnaCost: 4, defaultSize: 1 },
  { name: 'Mouth', dnaCost: 5, defaultSize: 1.2 },
  { name: 'Eye Spot', dnaCost: 2, defaultSize: 0.8 },
]

function loadGame(): GameState | null {
  const raw = localStorage.getItem(STORAGE_KEY)
  if (!raw) return null
  try {
    return JSON.parse(raw) as GameState
  } catch {
    return null
  }
}

function saveGame(state: GameState) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
}

function Planet({ scale = 1, close = false }: { scale?: number; close?: boolean }) {
  const planet = useMemo(() => generatePlanetModel(), [])

  useFrame((state) => {
    state.scene.rotation.y += 0.002
  })

  return (
    <group scale={scale} position={[close ? -0.8 : 0, close ? -0.3 : 0, 0]}>
      <mesh>
        <sphereGeometry args={[planet.size, 48, 48]} />
        <meshStandardMaterial color={planet.waterColor} roughness={0.7} metalness={0.1} />
      </mesh>
      {planet.continents.map((continent) => (
        <mesh key={continent.id} position={continent.position} rotation={continent.rotation}>
          <icosahedronGeometry args={[continent.size, 0]} />
          <meshStandardMaterial color={planet.groundColor} roughness={0.9} />
        </mesh>
      ))}
    </group>
  )
}

function FloatingButton({
  label,
  onClick,
  position,
}: {
  label: string
  onClick: () => void
  position: [number, number, number]
}) {
  return (
    <Float speed={2} floatIntensity={0.8} rotationIntensity={0.4}>
      <mesh position={position} onClick={onClick}>
        <boxGeometry args={[2.4, 0.5, 0.3]} />
        <meshStandardMaterial color="#7c4dff" emissive="#4527a0" emissiveIntensity={1.1} />
        <Html center>
          <button className="overlay-button" onClick={onClick}>
            {label}
          </button>
        </Html>
      </mesh>
    </Float>
  )
}

function StrategyPreview({ aggressive }: { aggressive: boolean }) {
  return (
    <div className={`strategy-preview ${aggressive ? 'aggressive' : 'peaceful'}`}>
      <div className="cell core" />
      <div className="cell target" />
      <p>{aggressive ? 'Cell attacks other cells' : 'Cell absorbs microelements'}</p>
    </div>
  )
}

function App(): JSX.Element {
  const existing = loadGame()
  const [game, setGame] = useState<GameState>(
    existing ?? {
      started: false,
      screen: 'main',
      strategy: null,
      cellColor: '#80deea',
      cellParts: [],
    },
  )

  const updateGame = (next: GameState) => {
    setGame(next)
    saveGame(next)
  }

  const totalDNA = game.cellParts.reduce((acc, part) => acc + part.dnaCost * part.size, 0)

  const addPart = (name: string, dnaCost: number, defaultSize: number) => {
    const next: GameState = {
      ...game,
      cellParts: [...game.cellParts, { id: Date.now() + Math.random(), name, dnaCost, size: defaultSize }],
    }
    updateGame(next)
  }

  const removePart = (id: number) => {
    updateGame({ ...game, cellParts: game.cellParts.filter((part) => part.id !== id) })
  }

  const resizePart = (id: number, size: number) => {
    updateGame({
      ...game,
      cellParts: game.cellParts.map((part) => (part.id === id ? { ...part, size } : part)),
    })
  }

  return (
    <div className="app-root">
      <Canvas camera={{ position: [0, 0, game.screen === 'main' ? 5.5 : 3.3], fov: 52 }}>
        <color attach="background" args={[game.screen === 'editor' ? '#003b59' : '#10142c']} />
        <ambientLight intensity={0.75} />
        <directionalLight position={[2, 2, 4]} intensity={2} />
        <Planet scale={game.screen === 'main' ? 1.5 : game.screen === 'start' ? 1.8 : 2.2} close={game.screen !== 'main'} />
        <OrbitControls enableZoom={false} enablePan={false} enableRotate={game.screen === 'editor'} />

        {game.screen === 'main' && (
          <>
            <FloatingButton
              label="Start New Game"
              onClick={() =>
                updateGame({
                  started: true,
                  screen: 'start',
                  strategy: null,
                  cellColor: '#80deea',
                  cellParts: [],
                })
              }
              position={[0, -1.1, 1.3]}
            />
            {existing?.started && (
              <FloatingButton
                label="Continue Game"
                onClick={() => updateGame({ ...existing, screen: existing.strategy ? 'editor' : 'start' })}
                position={[0, -1.9, 1.3]}
              />
            )}
          </>
        )}
      </Canvas>

      {game.screen === 'main' && (
        <div className="hud top-title">
          <h1>Evo</h1>
          <p>Cell-stage survival simulation</p>
        </div>
      )}

      {game.screen === 'start' && (
        <div className="hud strategy-select">
          <h2>Choose evolution strategy</h2>
          <div className="strategy-grid">
            <button
              className="strategy-card red"
              onClick={() => updateGame({ ...game, strategy: 'aggressive', screen: 'editor' })}
            >
              <h3>Aggressive</h3>
              <StrategyPreview aggressive />
            </button>
            <button
              className="strategy-card green"
              onClick={() => updateGame({ ...game, strategy: 'peaceful', screen: 'editor' })}
            >
              <h3>Peaceful</h3>
              <StrategyPreview aggressive={false} />
            </button>
          </div>
        </div>
      )}

      {game.screen === 'editor' && (
        <div className="hud editor-layout">
          <aside className="panel parts-panel">
            <h3>Cell Parts</h3>
            <div className="lib-list">
              {PART_LIBRARY.map((part) => (
                <button key={part.name} onClick={() => addPart(part.name, part.dnaCost, part.defaultSize)}>
                  + {part.name} ({part.dnaCost} DNA)
                </button>
              ))}
            </div>
            <h4>Installed</h4>
            <div className="installed-list">
              {game.cellParts.length === 0 && <p>No parts yet</p>}
              {game.cellParts.map((part) => (
                <div key={part.id} className="installed-item">
                  <strong>{part.name}</strong>
                  <label>
                    Size
                    <input
                      type="range"
                      min={0.5}
                      max={3}
                      step={0.1}
                      value={part.size}
                      onChange={(event) => resizePart(part.id, Number(event.target.value))}
                    />
                  </label>
                  <small>DNA: {(part.dnaCost * part.size).toFixed(1)}</small>
                  <button className="danger" onClick={() => removePart(part.id)}>
                    Remove
                  </button>
                </div>
              ))}
            </div>
          </aside>

          <main className="panel editor-main">
            <h3>Cell Body</h3>
            <div className="cell-preview-wrap">
              <div className="cell-preview" style={{ backgroundColor: game.cellColor }} />
            </div>
            <label>
              Recolor
              <input
                type="color"
                value={game.cellColor}
                onChange={(event) => updateGame({ ...game, cellColor: event.target.value })}
              />
            </label>
            <p>Strategy: {game.strategy ?? 'not selected'}</p>
            <p className="dna">Total DNA complexity: {totalDNA.toFixed(1)}</p>
            <button onClick={() => updateGame({ ...game, screen: 'main' })}>Back to main screen</button>
          </main>
        </div>
      )}
    </div>
  )
}

export default App
