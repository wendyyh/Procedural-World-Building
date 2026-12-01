import { useEffect, useMemo, useRef } from 'react'
import { ParcelField } from './ParcelField.jsx'
import { ivyWallPoint, wallAnchorAt } from './ivyWall.js'
import { Line } from '@react-three/drei'
import { foundationHeight } from './buildingModel.js'
import { buildingGrid, groundGeometry } from './groundGeometry.js'
import { districtGroundAt } from './worldModel.js'
import { SEEDS, PLANT_SITES } from './plantedEcology.js'

function Outline({ x, z, width, depth, y, color, dashed = false }) {
  return <Line points={[[x - width / 2, y, z - depth / 2], [x + width / 2, y, z - depth / 2], [x + width / 2, y, z + depth / 2], [x - width / 2, y, z + depth / 2], [x - width / 2, y, z - depth / 2]]} color={color} lineWidth={1.5} dashed={dashed} dashSize={0.35} gapSize={0.2} raycast={() => null} />
}

export function BuilderInteraction({ model, editor }) {
  const pressed = useRef(null)
  const finishedDrawing = useRef(false)
  const interactive = editor.mode !== 'explore'
  const showGrid = ['build', 'move'].includes(editor.mode)
  const surface = useMemo(() => model && interactive ? groundGeometry(model.heights) : null, [model?.heights, interactive])
  const grid = useMemo(() => model && showGrid ? buildingGrid(model) : null, [model, showGrid])
  useEffect(() => () => surface?.dispose(), [surface])
  useEffect(() => () => grid?.dispose(), [grid])
  if (!model) return null
  const { mode, seedKind, hover, ghost, invalid, selectedId, onHover, onAction } = editor
  const ground = (x, z) => districtGroundAt(model, x, z)
  const ghostBase = ghost ? foundationHeight(ground, ghost.x, ghost.z, ghost.width, ghost.depth) : 0
  const localPoint = (event, building, seed) => {
    const point = { x: event.point.x - model.ox, y: event.point.y, z: event.point.z - model.oz, buildingId: building?.authoredId, seedId: seed?.id }
    if (mode === 'plant' && seedKind === 'ivy' && building) {
      const structure = editor.structures?.find(s => s.id === building.id)
      point.wallAnchor = wallAnchorAt(building, point, event.face?.normal, structure)
    }
    return point
  }
  const handlers = (building, seed) => interactive ? {
    onPointerDown: (event) => {
      finishedDrawing.current = false
      if (!editor.onDrawStart || event.button !== 0 || !event.isPrimary) return
      event.stopPropagation()
      pressed.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
      editor.onDrawStart(localPoint(event))
    },
    onPointerCancel: () => { pressed.current = null; editor.onDrawCancel?.() },
    onPointerMove: (event) => { event.stopPropagation(); onHover(localPoint(event, building, seed)) },
    onPointerUp: (event) => {
      const start = pressed.current
      pressed.current = null
      if (!editor.onDrawEnd || start?.id !== event.pointerId) return
      event.stopPropagation()
      finishedDrawing.current = true
      editor.onDrawEnd(localPoint(event), Math.hypot(event.clientX - start.x, event.clientY - start.y) > 5)
    },
    onClick: (event) => {
      event.stopPropagation()
      if (!finishedDrawing.current && !editor.onDrawStart && event.delta <= 5 && event.button === 0) onAction(localPoint(event, building, seed))
    },
  } : {}
  const selected = model.buildings.find((b) => b.authoredId === selectedId)
  const validColor = invalid ? '#b75c48' : '#458960'
  const hoveredHost = model.buildings.find(b => b.authoredId === hover?.buildingId)
  const wallPoint = hoveredHost && hover?.wallAnchor && ivyWallPoint(hoveredHost, hover.wallAnchor)
  return <group position={[model.ox, 0, model.oz]}>
    {editor.fieldCells && <ParcelField cells={editor.fieldCells} />}
    {grid && <lineSegments geometry={grid} raycast={() => null}><lineBasicMaterial color="#858e73" transparent opacity={.23} /></lineSegments>}
    {mode === 'plant' && seedKind === 'ivy' && model.buildings.map(b => {
      const hovered = hover?.buildingId === b.authoredId
      return <mesh key={`host-${b.authoredId}`} position={[b.x, b.base + b.height / 2, b.z]} raycast={() => null}><boxGeometry args={[b.width + .14, b.height + .12, b.depth + .14]} /><meshBasicMaterial wireframe color={hovered ? validColor : '#458960'} transparent opacity={hovered ? .45 : .22} depthWrite={false} /></mesh>
    })}
    {interactive && <mesh geometry={surface} {...handlers()}><meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} /></mesh>}
    {model.buildings.map((b) => <mesh key={b.authoredId} position={[b.x, b.base + b.height / 2, b.z]} {...(editor.onDrawStart ? {} : handlers(b))}>
      <boxGeometry args={[b.width + 0.1, b.height + 0.2, b.depth + 0.1]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
    </mesh>)}
    {selected && <Outline x={selected.x} z={selected.z} width={selected.width + 0.35} depth={selected.depth + 0.35} y={selected.base + 0.07} color="#497a61" />}
    {model.plantedSeeds.filter(p => mode === 'select' || p.id === editor.pinnedFernId || p.id === selectedId).map((p) => {
      const host = model.buildings.find((b) => b.authoredId === p.buildingId)
      if (host && p.wallAnchor) {
        return <mesh key={p.id} position={ivyWallPoint(host, p.wallAnchor)} {...handlers(undefined, p)}><sphereGeometry args={[.15, 10, 8]} /><meshStandardMaterial color={p.id === selectedId ? '#f4c37b' : SEEDS.ivy.color} /></mesh>
      }
      const x = host ? host.x : p.x, z = host ? host.z + host.depth / 2 + 0.3 : p.z, y = ground(x, z)
      const pinned = p.id === editor.pinnedFernId
      const inspectFern = mode === 'select' && p.kind === 'fern'
      return <group key={p.id} position={[x, y + 0.1, z]}>
        {inspectFern && <mesh position={[0, .42, 0]} {...handlers(undefined, p)}><sphereGeometry args={[.65, 10, 8]} /><meshBasicMaterial transparent opacity={0} colorWrite={false} depthWrite={false} /></mesh>}
        <mesh position={[0, 0.18, 0]} {...(mode === 'select' ? handlers(undefined, p) : { raycast: () => null })}><sphereGeometry args={[0.18, 10, 8]} /><meshStandardMaterial color={selectedId === p.id ? '#f4c37b' : SEEDS[p.kind].color} emissive={selectedId === p.id ? '#78633f' : '#000000'} /></mesh>
        <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={pinned || inspectFern ? 4 : 0} raycast={() => null}>
          <ringGeometry args={pinned ? [.7, .8, 36] : inspectFern ? [.43, .5, 28] : [.24, .29, 28]} />
          <meshBasicMaterial color={selectedId === p.id || pinned ? '#e5af5f' : '#faf2d8'} transparent opacity={.85} depthTest={!pinned && !inspectFern} depthWrite={false} />
        </mesh>
      </group>
    })}
    {hover && ghost && <group>
      <mesh position={[ghost.x, ghostBase + (ghost.height ?? ghost.floors * 1.95) / 2, ghost.z]} raycast={() => null}>
        <boxGeometry args={[ghost.width, ghost.height ?? ghost.floors * 1.95, ghost.depth]} /><meshStandardMaterial color={validColor} transparent opacity={0.28} depthWrite={false} />
      </mesh>
      <Outline x={ghost.x} z={ghost.z} width={ghost.width} depth={ghost.depth} y={ghostBase + .07} color={validColor} />
    </group>}
    {hover && mode === 'plant' && <mesh position={wallPoint || [hover.x, hoveredHost ? hover.y + .12 : ground(hover.x, hover.z) + .085, hover.z]} rotation={wallPoint ? [0, hover.wallAnchor.side * Math.PI / 2, 0] : [-Math.PI / 2, 0, 0]} raycast={() => null}>
      <ringGeometry args={[PLANT_SITES[seedKind].radius, PLANT_SITES[seedKind].radius + .08, 36]} /><meshBasicMaterial color={validColor} transparent opacity={0.9} />
    </mesh>}
  </group>
}
