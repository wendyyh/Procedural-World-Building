import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'

const windTime = { value: 0 }

export function WorldBreeze() {
  const reduced = useRef(false)
  useEffect(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => { reduced.current = motion.matches }
    update()
    motion.addEventListener('change', update)
    return () => motion.removeEventListener('change', update)
  }, [])
  useFrame(() => { windTime.value = reduced.current ? 0 : performance.now() / 1000 })
  return null
}

function breeze(shader, declarations, position, displacement) {
  shader.uniforms.windTime = windTime
  shader.vertexShader = 'uniform float windTime;\n' + declarations + '\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    vec3 wp = ${position};
    float phase = dot(wp, vec3(.61,.19,.37));
    float gust = (.55 + .35*sin(windTime*.72-phase*.36)) * sin(windTime*1.8-phase)
               + .14*sin(windTime*3.8+phase*1.7);
    ${displacement}`)
}

export function leafBreeze(shader) {
  breeze(shader, 'attribute float flex;', '(modelMatrix * vec4(position,1.)).xyz', 'transformed.xz += vec2(.11,.045)*gust*flex;')
}

export function canopyBreeze(shader) {
  breeze(shader, '', '(modelMatrix * instanceMatrix * vec4(position,1.)).xyz', 'transformed.xz += vec2(.045,.018)*gust*max(position.y,0.);')
}
