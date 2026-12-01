import { useMemo } from 'react'
import { Html, Line } from '@react-three/drei'
import { GRID } from './worldModel.js'

export function StructureDebug({ model, current }) {
  const boundary = useMemo(() => {
    const points = [], point = (x, z) => [x - 12, model.heights[z * GRID + x] + .18, z - 12]
    for (let x = 0; x < GRID; x++) points.push(point(x, 0))
    for (let z = 1; z < GRID; z++) points.push(point(GRID - 1, z))
    for (let x = GRID - 2; x >= 0; x--) points.push(point(x, GRID - 1))
    for (let z = GRID - 2; z >= 0; z--) points.push(point(0, z))
    return points
  }, [model])
  return <group position={[model.ox, 0, model.oz]}>
    <Line points={boundary} color={current ? '#f1c978' : '#687b69'} lineWidth={current ? 2 : 1} dashed={!current} dashSize={.5} gapSize={.25} depthTest={false} raycast={() => null} />
    <Html position={[0, .8, -10.5]} center style={{ pointerEvents: 'none' }} zIndexRange={[2, 0]}><span className="debug-parcel-label">Parcel {model.key}</span></Html>
    {model.buildings.map(b => <Line key={b.id} points={[[b.x - b.width / 2, b.base + .16, b.z - b.depth / 2], [b.x + b.width / 2, b.base + .16, b.z - b.depth / 2], [b.x + b.width / 2, b.base + .16, b.z + b.depth / 2], [b.x - b.width / 2, b.base + .16, b.z + b.depth / 2], [b.x - b.width / 2, b.base + .16, b.z - b.depth / 2]]} color="#735b3a" lineWidth={1.4} depthTest={false} raycast={() => null} />)}
  </group>
}
