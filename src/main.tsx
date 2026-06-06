import {StrictMode} from 'react'
import {createRoot} from 'react-dom/client'
import './index.css'
import PlanetView from "./compoments/planet_view.tsx";
import {Canvas} from "@react-three/fiber";
import {generatePlanetModel} from "./planet/planet.ts";

const planet = generatePlanetModel();

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <Canvas camera={{position: [0, 0, 5.5], fov: 52}}>
            <ambientLight intensity={0.75} />
            <directionalLight position={[2, 2, 4]} intensity={2} />
            <PlanetView model={planet} scale={1}/>
        </Canvas>
    </StrictMode>,
)
