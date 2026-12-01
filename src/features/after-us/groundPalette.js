import { Color } from 'three'
import { clamp } from './worldMath.js'
import { reserveCover } from './neighborhoodTerrain.js'
import { seasonalGround } from './seasons.js'
const bank = new Color('#889e78'), ridge = new Color('#aaab7f'), rock = new Color('#94816c'), sand = new Color('#c5b496')
export function groundColor(model,snapshot,config,x,z,i,normalY){
  const color = new Color(model.barrier[i] > 0.5 ? '#a9aa9b' : '#bab6a0')
  if (model.landform && model.barrier[i] < .5) {
    const height = model.heights[i]
    const natural = reserveCover(model.ox + x - 12, model.oz + z - 12, model.seed)
    color.lerp(bank, natural * .9).lerp(ridge, clamp((height - .35) / 4.8))
    if (height < .15) color.lerp(sand, .6)
    color.lerp(rock, clamp((1 - normalY) * 3))
  }
  color.lerp(new Color('#89975e'), snapshot.cover[i] * 0.72)
  seasonalGround(color, config.season, snapshot.cover[i], model.barrier[i] > 0.5)
  color.offsetHSL(0, 0, ((x * 7 + z * 11 + model.tileSeed) % 5 - 2) * 0.009)
  return color
}
