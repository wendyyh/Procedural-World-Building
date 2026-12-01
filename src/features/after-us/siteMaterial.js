export const siteNoiseShader = `    float siteHash(vec2 p) {
      vec3 q = fract(vec3(p.xyx) * .1031);
      q += dot(q, q.yzx + 33.33);
      return fract((q.x + q.y) * q.z);
    }
    float siteNoise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f*f*(3.0-2.0*f);
      return mix(mix(siteHash(i),siteHash(i+vec2(1,0)),f.x),
        mix(siteHash(i+vec2(0,1)),siteHash(i+1.0),f.x),f.y);
    }
`
// Continuous site coordinates keep the soil grain aligned across parcel seams.
function finish(shader, shading) {
  shader.vertexShader = 'varying vec3 vSite;\n' + shader.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvSite = (modelMatrix * vec4(transformed, 1.0)).xyz;')
  shader.fragmentShader = `varying vec3 vSite;
${siteNoiseShader}
    ` + shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + shading)
}

export const soilShading = `      float soil = .47 * siteNoise(p*.48) + .3*siteNoise(p*1.8) + .16*siteNoise(p*5.1) + .07*siteNoise(p*15.);
      float moss = smoothstep(.38,.65,soil);
      float grain = siteNoise(p*38.);
      vec2 grit = p*13.;
      vec2 jitter = vec2(siteHash(floor(grit)),siteHash(floor(grit)+41.))*.65+.17;
      float stone = 1.-smoothstep(.025,.18+fwidth(grit.x)*.13,length(fract(grit)-jitter));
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
