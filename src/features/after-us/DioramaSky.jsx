import { useMemo } from 'react'

// Render behind the diorama. Lighting updates the shared sky color each frame,
// so the horizon keeps the current season and loses its warmth after sunset.
export function DioramaSky({ lighting }) {
  const uniforms = useMemo(() => ({ sky: { value: lighting.sky } }), [lighting])
  return <mesh frustumCulled={false} renderOrder={-1000} raycast={() => null}>
    <planeGeometry args={[2, 2]} />
    <shaderMaterial uniforms={uniforms} depthTest={false} depthWrite={false} toneMapped={false}
      vertexShader={`varying vec2 skyUv;
        void main() {
          skyUv = uv;
          gl_Position = vec4(position.xy, 0.999, 1.0);
        }`}
      fragmentShader={`uniform vec3 sky;
        varying vec2 skyUv;
        void main() {
          float daylight = smoothstep(0.19, 0.60, dot(sky, vec3(.21, .72, .07)));
          float height = skyUv.y + .06 * (skyUv.x - .5);
          vec3 high = mix(sky * .68, vec3(.39, .47, .56), .78 * daylight);
          vec3 horizon = mix(sky, vec3(.87, .69, .57), .64 * daylight);
          vec3 low = mix(sky * .78, vec3(.52, .58, .53), .65 * daylight);
          vec3 color = mix(low, horizon, smoothstep(-.14, .44, height));
          color = mix(color, high, smoothstep(.31, 1.08, height));
          gl_FragColor = vec4(color, 1.);
          #include <colorspace_fragment>
          float grain = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715))));
          gl_FragColor.rgb += (grain - .5) * .012;
        }`}
    />
  </mesh>
}
