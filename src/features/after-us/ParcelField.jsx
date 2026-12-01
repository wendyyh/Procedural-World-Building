import { useLayoutEffect, useMemo, useRef } from 'react'
import { Color, Object3D } from 'three'

export function ParcelField({ cells }) {
  const mesh = useRef(null)
  const stamp = useMemo(() => new Object3D(), [])
  useLayoutEffect(() => {
    if (!mesh.current) return
    const color = new Color()
    const dry = new Color('#d7c384'), lush = new Color('#317b60')
    cells.forEach(({ x, z, y, difference, vigor, eligible }, i) => {
      stamp.position.set(x, y, z)
      stamp.rotation.x = -Math.PI / 2
      stamp.updateMatrix()
      mesh.current.setMatrixAt(i, stamp.matrix)
      if (eligible !== undefined) color.set(eligible ? '#537d54' : '#b77662')
      else if (vigor !== undefined) color.copy(dry).lerp(lush, Math.min(1, Math.max(0, (vigor - .55) / .45)))
      else {
        color.set(difference > 0 ? '#586e8b' : '#efc976')
        color.multiplyScalar(1.1 - Math.min(.7, Math.abs(difference)))
      }
      mesh.current.setColorAt(i, color)
    })
    mesh.current.count = cells.length
    mesh.current.instanceMatrix.needsUpdate = true
    if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true
  }, [cells, stamp])
  return <instancedMesh ref={mesh} args={[null, null, 625]} frustumCulled={false} raycast={() => null}>
    <planeGeometry args={[.88, .88]} />
    <meshBasicMaterial transparent opacity={.56} depthWrite={false} toneMapped={false} />
  </instancedMesh>
}
