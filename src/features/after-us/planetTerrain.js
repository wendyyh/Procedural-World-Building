const ramp = v => {const t=Math.max(0,Math.min(1,v)); return t*t*(3-2*t)}
export function province(x,z,seed) {
  const phase=(seed%173)*.037
  const ridge=ramp((-z-14+7*Math.sin(x*.065+phase))/28)
  const delta=ramp((z-14+6*Math.sin(x*.073-phase))/28)
  const margin=Math.max(Math.abs(x),Math.abs(z))
  const coast=ramp((margin-49+2*Math.sin(x*.21+z*.15+phase))/10)
  return {ridge,delta,coast}
}
