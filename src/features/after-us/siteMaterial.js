import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping } from 'three'
import { randomFactory } from './worldMath.js'

// Red stores lattice noise, green stores a tile of scattered grit. Hardware
// mipmaps average both as the camera pulls back, including at parcel seams.
function makeSiteTexture() {
  const size = 256, cell = 8, data = new Uint8Array(size * size * 4)
  const random = randomFactory(0x6a73c)
  for (let z = 0; z < size; z += cell) for (let x = 0; x < size; x += cell) {
    const cx = 2 + random() * 4, cz = 2 + random() * 4
    for (let j = 0; j < cell; j++) for (let i = 0; i < cell; i++) {
      const offset = ((z + j) * size + x + i) * 4
      data[offset] = Math.floor(random() * 256)
      data[offset + 1] = 255 * Math.max(0, Math.min(1, 1.7 - Math.hypot(i + .5 - cx, j + .5 - cz)))
      data[offset + 3] = 255
    }
  }
  const texture = new DataTexture(data, size, size)
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.magFilter = LinearFilter
  texture.minFilter = LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}
const siteTexture = makeSiteTexture()
if (import.meta.hot) import.meta.hot.dispose(() => siteTexture.dispose())

const siteNoiseShader = `
    uniform sampler2D siteTexture;
    float siteNoise(vec2 p) { return texture2D(siteTexture, (p + .5) / 256.).r; }
`
// Continuous site coordinates keep the soil grain aligned across parcel seams.
function finish(shader, shading) {
  shader.uniforms.siteTexture = { value: siteTexture }
  shader.vertexShader = 'varying vec3 vSite;\n' + shader.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvSite = (modelMatrix * vec4(transformed, 1.0)).xyz;')
  shader.fragmentShader = `varying vec3 vSite;
${siteNoiseShader}
    ` + shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + shading)
}

export const soilShading = `      float soil = .47 * siteNoise(p*.48) + .3*siteNoise(p*1.8) + .16*siteNoise(p*5.1) + .07*siteNoise(p*15.);
      float moss = smoothstep(.38,.65,soil);
      float grain = siteNoise(p*38.);
      float stone = texture2D(siteTexture, p * (13. / 32.)).g;
      diffuseColor.rgb *= mix(vec3(.81,.72,.61),vec3(.65,.71,.53),moss);
      diffuseColor.rgb *= .76 + soil*.40 + grain*.12 + stone*.19;
`

export function soilFinish(shader) {
  finish(shader, `vec2 p=vSite.xz;
${soilShading}`)
}

export function weatheredSurface(shader) {
  finish(shader, `
    vec2 p = vSite.xz + vec2(.63,.91)*vSite.y;
    float patina=siteNoise(p*4.1)*.6+siteNoise(p*16.)*.3+siteNoise(p*64.)*.1;
    diffuseColor.rgb *= .68+patina*.64;
  `)
}

export function exposedEarth(shader) {
  finish(shader, `
    float u=vSite.x+vSite.z;
    float y=vSite.y+siteNoise(vec2(u*.73,0.))*.25;
    float beds=sin(y*22.+siteNoise(vec2(u*2.,y))*3.5)*.05;
    vec2 grit=vec2(u,y)*12.;
    float stones=smoothstep(.78,.92,siteNoise(grit));
    diffuseColor.rgb *= .75+siteNoise(vec2(u*3.,y*11.))*.4+beds;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.25,.19),stones*.7);
  `)
}
