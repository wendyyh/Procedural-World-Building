import { useLayoutEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'

// Keep fine edges at native CSS resolution. Spend extra pixels on Retina
// displays when both the canvas size and recent frame times allow it.
export function SceneResolution({ setDpr }) {
  const size = useThree(state => state.size)
  const sample = useRef({})
  useLayoutEffect(() => {
    const ceiling = Math.max(1, Math.min(window.devicePixelRatio, 1.6, Math.sqrt(3000000 / Math.max(1, size.width * size.height))))
    sample.current = { ceiling, current: ceiling, elapsed: 0, frames: 0, healthy: 0, skipUntil: performance.now() + 1500 }
    setDpr(ceiling)
  }, [size.width, size.height, setDpr])
  useFrame((_, delta) => {
    const s = sample.current
    if (s.ceiling <= 1 || document.hidden || performance.now() < s.skipUntil || delta <= 0) return
    s.elapsed += Math.min(delta, .25)
    s.frames++
    if (s.elapsed < 1.5) return
    const average = s.elapsed / s.frames
    s.healthy = average < .018 ? s.healthy + s.elapsed : 0
    s.elapsed = 0
    s.frames = 0
    let next = s.current
    if (average > .024) next = Math.max(1, s.current - .2)
    else if (s.healthy >= 10) next = Math.min(s.ceiling, s.current + .1)
    if (next === s.current) return
    s.current = next
    s.healthy = 0
    s.skipUntil = performance.now() + 1500
    setDpr(next)
  })
  return null
}
